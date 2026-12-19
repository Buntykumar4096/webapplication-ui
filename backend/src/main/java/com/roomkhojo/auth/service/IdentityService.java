package com.roomkhojo.auth.service;
import java.util.*;import java.sql.Timestamp;import java.time.Instant;
import org.springframework.stereotype.Service;import org.springframework.security.crypto.password.PasswordEncoder;import org.springframework.transaction.support.TransactionTemplate;import org.springframework.web.server.ResponseStatusException;import org.springframework.http.HttpStatus;
import org.springframework.context.ApplicationEventPublisher;
import com.roomkhojo.auth.repository.*;import com.roomkhojo.common.audit.AuditRepository;
@Service public class IdentityService {
 public static final String GENERIC="If this account is eligible, an email has been sent. Check your inbox and spam folder.";
 private final AuthRepository users;private final IdentityRepository repo;private final TransactionTemplate tx;private final TokenService tokens;private final OtpCrypto otp;private final PasswordEncoder passwords;private final AuthMailService mail;private final AuthLimits limits;private final AuditRepository audit;private final ApplicationEventPublisher events;
 public record SessionsRevoked(long userId){}
 public IdentityService(AuthRepository users,IdentityRepository repo,TransactionTemplate tx,TokenService tokens,OtpCrypto otp,PasswordEncoder passwords,AuthMailService mail,AuthLimits limits,AuditRepository audit,ApplicationEventPublisher events){this.users=users;this.repo=repo;this.tx=tx;this.tokens=tokens;this.otp=otp;this.passwords=passwords;this.mail=mail;this.limits=limits;this.audit=audit;this.events=events;}
 public static String email(String value){return value.trim().toLowerCase(Locale.ROOT);}
 public static void password(String value){if(value==null||value.length()<10||value.getBytes(java.nio.charset.StandardCharsets.UTF_8).length>72)throw new ResponseStatusException(HttpStatus.BAD_REQUEST,"Use at least 10 characters, up to 72 bytes, for your password.");}
 public Map<String,Object> register(String name,String email,String password,String mobile,String ip){
  email=email(email);password(password);mail.available();limits.request("register",email,ip);final String address=email;final String encoded=passwords.encode(password);
  return tx.execute(status->{
   repo.jdbc().update("INSERT IGNORE INTO users(display_name,email,password_hash,registration_pending) VALUES (:name,:email,:password,TRUE)",Map.of("name",name.trim(),"email",address,"password",passwords.encode(tokens.newRefreshToken())));
   var user=users.findByEmail(address).orElse(null);String challenge=tokens.newRefreshToken();
   if(user!=null){var row=repo.lock(user.id());if(Boolean.TRUE.equals(row.get("registration_pending"))&&"ACTIVE".equals(row.get("status"))){
    repo.jdbc().update("UPDATE users SET display_name=:name,mobile_no=:mobile,mobile_verified_at=NULL WHERE user_id=:id",Map.of("id",user.id(),"name",name.trim(),"mobile",mobile));
    repo.jdbc().update("INSERT IGNORE INTO user_roles(user_id,role_id,created_by_user_id,updated_by_user_id) SELECT :id,role_id,:id,:id FROM roles WHERE role_code='TENANT'",Map.of("id",user.id()));
    users.markSelfRegistered(user.id());challenge=issue(user.id(),address,"REGISTER",encoded);
   }}return Map.of("message",GENERIC,"challenge",challenge,"email",address,"verificationRequired",true);
  });
 }
 private String issue(long id,String email,String purpose,String encoded){
  limits.check("otp-account:"+id,8,900);String challenge=tokens.newRefreshToken(),code=otp.code();
  var p=new org.springframework.jdbc.core.namedparam.MapSqlParameterSource().addValue("id",id).addValue("purpose",purpose).addValue("challenge",challenge).addValue("hash",otp.hash(challenge+":"+purpose+":"+id,code)).addValue("password",encoded);
  repo.jdbc().update("DELETE FROM auth_otps WHERE user_id=:id AND purpose=:purpose",p);
  repo.jdbc().update("INSERT INTO auth_otps(user_id,purpose,challenge,code_hash,pending_password,expires_at) VALUES (:id,:purpose,:challenge,:hash,:password,DATE_ADD(CURRENT_TIMESTAMP(6),INTERVAL 5 MINUTE))",p);
  events.publishEvent(new AuthMailDelivery.Delivery(id,email,purpose,code,challenge));return challenge;
 }
 public Map<String,Object> recovery(String address,String ip){address=email(address);mail.available();limits.request("recovery",address,ip);final String email=address;
  String challenge=tx.execute(status->{var user=users.findByEmail(email).orElse(null);if(user==null)return tokens.newRefreshToken();var row=repo.lock(user.id());
   if(!"ACTIVE".equals(row.get("status"))||row.get("email_verified_at")==null||Boolean.TRUE.equals(row.get("registration_pending")))return tokens.newRefreshToken();
   if(!Boolean.TRUE.equals(row.get("password_login"))){events.publishEvent(new AuthMailDelivery.Delivery(user.id(),email,"GUIDANCE","",""));return tokens.newRefreshToken();}
   return issue(user.id(),email,"RESET",null);
  });return Map.of("message",GENERIC,"challenge",challenge);
 }
 public Map<String,Object> requestVerification(long id,String password,String ip){var user=users.findById(id).orElseThrow(this::invalid);if(!passwords.matches(password,user.passwordHash()))throw invalid();mail.available();limits.request("verify",user.email(),ip);
  return tx.execute(status->{var row=repo.lock(id);if(!"ACTIVE".equals(row.get("status"))||Boolean.TRUE.equals(row.get("registration_pending")))throw invalid();return Map.of("message",GENERIC,"challenge",issue(id,user.email(),"VERIFY",null));});
 }
 public Map<String,Object> verify(String address,String challenge,String code,String purpose,Long actor,String ip){address=email(address);limits.check("verify-ip:"+ip,60,900);limits.check("verify-email:"+address,20,900);final String email=address;
  Map<String,Object> result=tx.execute(status->{var user=users.findByEmail(email).orElse(null);if(user==null)return null;var row=repo.lock(user.id());
   if(!"ACTIVE".equals(row.get("status")))return null;
   if(purpose.equals("VERIFY")&&(actor==null||actor!=user.id()))return null;
   var list=repo.jdbc().queryForList("SELECT * FROM auth_otps WHERE user_id=:id AND purpose=:purpose FOR UPDATE",Map.of("id",user.id(),"purpose",purpose));if(list.isEmpty())return null;var entry=list.get(0);
   if(instant(entry.get("expires_at")).isBefore(Instant.now())||((Number)entry.get("attempts")).intValue()>=5){deleteOtp(user.id(),purpose);return null;}
   int attempts=((Number)entry.get("attempts")).intValue()+1;repo.jdbc().update("UPDATE auth_otps SET attempts=:attempts WHERE user_id=:id AND purpose=:purpose",Map.of("id",user.id(),"purpose",purpose,"attempts",attempts));
   if(!challenge.equals(entry.get("challenge"))||!otp.matches((String)entry.get("code_hash"),challenge+":"+purpose+":"+user.id(),code)){if(attempts>=5)deleteOtp(user.id(),purpose);return null;}
   deleteOtp(user.id(),purpose);
   if(purpose.equals("RESET")){
    if(row.get("email_verified_at")==null||!Boolean.TRUE.equals(row.get("password_login"))||Boolean.TRUE.equals(row.get("registration_pending")))return null;
    String grant=tokens.newRefreshToken();repo.jdbc().update("DELETE FROM auth_reset_grants WHERE user_id=:id",Map.of("id",user.id()));repo.jdbc().update("INSERT INTO auth_reset_grants VALUES (:hash,:id,DATE_ADD(CURRENT_TIMESTAMP(6),INTERVAL 5 MINUTE))",Map.of("hash",tokens.hash(grant),"id",user.id()));return Map.of("resetAuthorization",grant);
   }
   if(purpose.equals("REGISTER")){
    if(!Boolean.TRUE.equals(row.get("registration_pending")))return null;
    repo.jdbc().update("UPDATE users SET password_hash=:hash,registration_pending=FALSE,password_login=TRUE,email_verified_at=CURRENT_TIMESTAMP(6),session_version=session_version+1 WHERE user_id=:id",Map.of("id",user.id(),"hash",entry.get("pending_password")));
    audit.record(user.id(),"USER_REGISTERED","users",user.id(),"Account activated after email verification");
   }else repo.jdbc().update("UPDATE users SET email_verified_at=CURRENT_TIMESTAMP(6) WHERE user_id=:id",Map.of("id",user.id()));
   audit.record(user.id(),"EMAIL_VERIFIED","users",user.id(),"Email ownership verified");return Map.of("message","Email verified. You can now sign in.");
  });if(result==null)throw invalid();return result;
 }
 private Instant instant(Object value){return value instanceof Timestamp timestamp?timestamp.toInstant():((java.time.LocalDateTime)value).toInstant(java.time.ZoneOffset.UTC);}
 private void deleteOtp(long id,String purpose){repo.jdbc().update("DELETE FROM auth_otps WHERE user_id=:id AND purpose=:purpose",Map.of("id",id,"purpose",purpose));}
 public void reset(String grant,String password,String confirm,String ip){password(password);if(!password.equals(confirm))throw new ResponseStatusException(HttpStatus.BAD_REQUEST,"Passwords do not match.");limits.check("reset-ip:"+ip,30,900);
  String address=tx.execute(status->{String hash=tokens.hash(grant);var ids=repo.jdbc().queryForList("SELECT user_id FROM auth_reset_grants WHERE token_hash=:hash",Map.of("hash",hash),Long.class);if(ids.isEmpty())return null;long id=ids.get(0);var row=repo.lock(id);
   var valid=repo.jdbc().queryForList("SELECT user_id FROM auth_reset_grants WHERE token_hash=:hash AND expires_at>CURRENT_TIMESTAMP(6) FOR UPDATE",Map.of("hash",hash),Long.class);
   if(valid.isEmpty()||!"ACTIVE".equals(row.get("status"))||row.get("email_verified_at")==null||!Boolean.TRUE.equals(row.get("password_login")))return null;
   repo.jdbc().update("UPDATE users SET password_hash=:hash,session_version=session_version+1,updated_by_user_id=:id WHERE user_id=:id",Map.of("id",id,"hash",passwords.encode(password)));
   for(String table:List.of("auth_reset_grants","auth_otps","refresh_tokens","admin_sessions","communication_tickets"))repo.jdbc().update("DELETE FROM "+table+" WHERE user_id=:id",Map.of("id",id));
   repo.jdbc().update("UPDATE admin_security SET auth_version=auth_version+1 WHERE user_id=:id",Map.of("id",id));events.publishEvent(new SessionsRevoked(id));audit.record(id,"PASSWORD_RESET","users",id,"Password reset; all sessions revoked");return (String)row.get("email");
  });if(address==null)throw invalid();try{mail.changed(address);}catch(ResponseStatusException ignored){/* Reset succeeds even if the security notice cannot be delivered. */}
 }
 public void profile(long id,String name,String mobile){repo.jdbc().update("UPDATE users SET display_name=:name,mobile_verified_at=IF(mobile_no=:mobile,mobile_verified_at,NULL),mobile_no=:mobile,updated_by_user_id=:id WHERE user_id=:id AND status='ACTIVE' AND registration_pending=FALSE",Map.of("id",id,"name",name.trim(),"mobile",mobile));}
 private ResponseStatusException invalid(){return new ResponseStatusException(HttpStatus.BAD_REQUEST,"Code or authorization is invalid or expired. Request a new code and try again.");}
}
