package com.roomkhojo.admin.service;

import java.time.Instant;
import java.util.*;
import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import org.springframework.stereotype.Service;
import org.springframework.transaction.support.TransactionTemplate;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;
import com.roomkhojo.admin.repository.AdminRepository;
import com.roomkhojo.auth.repository.AuthRepository;
import com.roomkhojo.auth.service.TokenService;

@Service
public class AdminAuthService {
    private final AdminRepository repository;
    private final AuthRepository users;
    private final PasswordEncoder passwords;
    private final TokenService tokens;
    private final AdminCrypto crypto;
    private final TransactionTemplate transactions;
    public AdminAuthService(AdminRepository repository,AuthRepository users,PasswordEncoder passwords,TokenService tokens,AdminCrypto crypto,TransactionTemplate transactions) {
        this.repository=repository;this.users=users;this.passwords=passwords;this.tokens=tokens;this.crypto=crypto;this.transactions=transactions;
    }
    public void limit(String bucket) {
        Boolean allowed=transactions.execute(status->{
            String hash=tokens.hash(bucket);var p=Map.of("hash",hash);
            repository.jdbc().update("INSERT IGNORE INTO admin_login_limits VALUES (:hash,CURRENT_TIMESTAMP(6),0)",p);
            repository.jdbc().queryForList("SELECT bucket_hash FROM admin_login_limits WHERE bucket_hash=:hash FOR UPDATE",p);
            repository.jdbc().update("UPDATE admin_login_limits SET attempts=0,window_start=CURRENT_TIMESTAMP(6) WHERE bucket_hash=:hash AND window_start<DATE_SUB(CURRENT_TIMESTAMP(6),INTERVAL 15 MINUTE)",p);
            int attempts=repository.jdbc().queryForObject("SELECT attempts FROM admin_login_limits WHERE bucket_hash=:hash",p,Integer.class);
            if(attempts>=10)return false;
            repository.jdbc().update("UPDATE admin_login_limits SET attempts=attempts+1 WHERE bucket_hash=:hash",p);return true;
        });
        if(!Boolean.TRUE.equals(allowed))throw new ResponseStatusException(HttpStatus.TOO_MANY_REQUESTS,"Too many attempts. Try again in 15 minutes.");
    }
    public Map<String,Object> login(String email,String password,String remoteAddress) {
        limit("login-ip:"+remoteAddress);limit("login-email:"+email.toLowerCase(Locale.ROOT).trim());
        var user=users.findByEmail(email.toLowerCase(Locale.ROOT).trim()).orElseThrow(this::unauthorized);
        if(!repository.administrative(user.id())||!passwords.matches(password,user.passwordHash()))throw unauthorized();
        var security=repository.jdbc().queryForMap("SELECT totp_secret,auth_version FROM admin_security WHERE user_id=:id",Map.of("id",user.id()));
        boolean enroll=security.get("totp_secret")==null;
        String secret=enroll?crypto.newSecret():"";
        String sealed=enroll?crypto.encrypt(secret):"";
        String ticket=tokens.adminTicket(user.id(),((Number)security.get("auth_version")).longValue(),sealed);
        var result=new HashMap<String,Object>();result.put("challenge",ticket);result.put("enrollmentRequired",enroll);
        if(enroll){result.put("secret",secret);result.put("otpAuthUri","otpauth://totp/RoomKhojo:"+URLEncoder.encode(user.email(),StandardCharsets.UTF_8)+"?secret="+secret+"&issuer=RoomKhojo&algorithm=SHA1&digits=6&period=30");}
        return result;
    }
    public String complete(String ticket,String code,String remoteAddress) {
        limit("mfa-ip:"+remoteAddress);
        var claims=tokens.verifyAdminTicket(ticket);
        long id=Long.parseLong(claims.getSubject());limit("mfa-user:"+id);
        return transactions.execute(status->{
            if(!repository.administrative(id))throw unauthorized();
            var row=repository.jdbc().queryForMap("SELECT * FROM admin_security WHERE user_id=:id FOR UPDATE",Map.of("id",id));
            long version=((Number)row.get("auth_version")).longValue();
            if(version!=((Number)claims.get("version")).longValue())throw unauthorized();
            String existing=(String)row.get("totp_secret");String proposed=(String)claims.get("enroll");
            if(existing!=null&&!proposed.isEmpty())throw unauthorized();
            String sealed=existing==null?proposed:existing;if(sealed==null||sealed.isBlank())throw unauthorized();
            long step=crypto.verify(crypto.decrypt(sealed),code,((Number)row.get("totp_last_step")).longValue());
            if(step<0)throw unauthorized();
            repository.jdbc().update("UPDATE admin_security SET totp_secret=:secret,totp_last_step=:step WHERE user_id=:id",Map.of("secret",sealed,"step",step,"id",id));
            String session=tokens.newRefreshToken();repository.jdbc().update("INSERT INTO admin_sessions(session_hash,user_id,auth_version,expires_at) VALUES (:hash,:id,:version,:expires)",Map.of("hash",tokens.hash(session),"id",id,"version",version,"expires",java.sql.Timestamp.from(Instant.now().plusSeconds(1800))));
            repository.jdbc().update("UPDATE users SET last_login_at=CURRENT_TIMESTAMP(6) WHERE user_id=:id",Map.of("id",id));
            repository.audit(id,"ADMIN_LOGIN","users",id,null,null,"Password and TOTP verified");
            return session;
        });
    }
    public Long sessionUser(String session) {
        if(session==null||session.length()>200)return null;
        var ids=repository.jdbc().queryForList("SELECT s.user_id FROM admin_sessions s JOIN admin_security a ON a.user_id=s.user_id AND a.auth_version=s.auth_version JOIN users u ON u.user_id=s.user_id WHERE s.session_hash=:hash AND s.expires_at>CURRENT_TIMESTAMP(6) AND u.status='ACTIVE' AND u.is_active=TRUE",Map.of("hash",tokens.hash(session)),Long.class);
        return ids.isEmpty()||!repository.administrative(ids.get(0))?null:ids.get(0);
    }
    public Map<String,Object> me(long id) {
        var user=users.findById(id).orElseThrow(this::unauthorized);
        var security=repository.jdbc().queryForMap("SELECT must_change_password FROM admin_security WHERE user_id=:id",Map.of("id",id));
        return Map.of("id",id,"name",user.name(),"email",user.email(),"role",repository.superAdmin(id)?"SUPER_ADMIN":"ADMIN","permissions",repository.permissions(id),"mustChangePassword",security.get("must_change_password"),"mobile",repository.jdbc().queryForObject("SELECT COALESCE(mobile_no,'') FROM users WHERE user_id=:id",Map.of("id",id),String.class));
    }
    public void require(long id,String permission) {
        if(!repository.administrative(id))throw new ResponseStatusException(HttpStatus.FORBIDDEN);
        if(Boolean.TRUE.equals(repository.jdbc().queryForObject("SELECT must_change_password FROM admin_security WHERE user_id=:id",Map.of("id",id),Boolean.class)))throw new ResponseStatusException(HttpStatus.FORBIDDEN,"Change your temporary password in My Profile first");
        if("SUPER_ADMIN".equals(permission)?!repository.superAdmin(id):!repository.permissions(id).contains(permission))throw new ResponseStatusException(HttpStatus.FORBIDDEN,"Permission required");
    }
    public void logout(String session) {if(session!=null)repository.jdbc().update("DELETE FROM admin_sessions WHERE session_hash=:hash",Map.of("hash",tokens.hash(session)));}
    public void verifySensitive(long id,String password,String code) {
        var user=users.findById(id).orElseThrow(this::unauthorized);
        if(!passwords.matches(password,user.passwordHash()))throw unauthorized();
        var row=repository.jdbc().queryForMap("SELECT totp_secret,totp_last_step FROM admin_security WHERE user_id=:id FOR UPDATE",Map.of("id",id));
        if(row.get("totp_secret")==null)throw unauthorized();
        long step=crypto.verify(crypto.decrypt((String)row.get("totp_secret")),code,((Number)row.get("totp_last_step")).longValue());
        if(step<0)throw unauthorized();
        repository.jdbc().update("UPDATE admin_security SET totp_last_step=:step WHERE user_id=:id",Map.of("step",step,"id",id));
    }
    public ResponseStatusException unauthorized() {return new ResponseStatusException(HttpStatus.UNAUTHORIZED,"Invalid administrator credentials or authenticator code");}
}
