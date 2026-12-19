package com.roomkhojo.auth.service;
import java.util.*;import java.time.Instant;
import org.springframework.stereotype.Service;import org.springframework.beans.factory.annotation.Value;import org.springframework.security.oauth2.jwt.*;import org.springframework.security.oauth2.jose.jws.SignatureAlgorithm;import org.springframework.security.crypto.password.PasswordEncoder;import org.springframework.transaction.support.TransactionTemplate;import org.springframework.web.server.ResponseStatusException;import org.springframework.http.HttpStatus;import org.springframework.dao.DuplicateKeyException;
import com.roomkhojo.auth.repository.*;import com.roomkhojo.common.audit.AuditRepository;
@Service public class GoogleIdentityService {
 private final String clientId;private final JwtDecoder decoder;private final IdentityRepository repo;private final AuthRepository users;private final PasswordEncoder passwords;private final TokenService tokens;private final TransactionTemplate tx;private final AuthLimits limits;private final AuditRepository audit;
 public GoogleIdentityService(@Value("${app.auth.google-client-id:}") String clientId,IdentityRepository repo,AuthRepository users,PasswordEncoder passwords,TokenService tokens,TransactionTemplate tx,AuthLimits limits,AuditRepository audit){this.clientId=clientId;this.repo=repo;this.users=users;this.passwords=passwords;this.tokens=tokens;this.tx=tx;this.limits=limits;this.audit=audit;this.decoder=NimbusJwtDecoder.withJwkSetUri("https://www.googleapis.com/oauth2/v3/certs").jwsAlgorithm(SignatureAlgorithm.RS256).build();}
 public String clientId(){return clientId;}
 public String challenge(String ip){if(clientId.isBlank())throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE,"Google sign-in is not configured yet.");limits.check("google-challenge:"+ip,60,900);String nonce=tokens.newRefreshToken();repo.jdbc().update("INSERT INTO auth_google_nonces VALUES (:hash,DATE_ADD(CURRENT_TIMESTAMP(6),INTERVAL 5 MINUTE))",Map.of("hash",tokens.hash(nonce)));return nonce;}
 public long signIn(String credential,String nonce,Long actor,String password,String ip){limits.check("google-login:"+ip,30,900);if(clientId.isBlank()||nonce==null||nonce.length()!=43)throw invalid();
  if(repo.jdbc().update("DELETE FROM auth_google_nonces WHERE nonce_hash=:hash AND expires_at>CURRENT_TIMESTAMP(6)",Map.of("hash",tokens.hash(nonce)))!=1)throw invalid();
  Jwt jwt;try{jwt=decoder.decode(credential);validate(jwt,clientId,nonce);}catch(RuntimeException ex){throw invalid();}
  String subject=jwt.getSubject(),email=IdentityService.email(jwt.getClaimAsString("email"));
  try{return tx.execute(status->{
   var ids=repo.jdbc().queryForList("SELECT user_id FROM users WHERE google_subject=:sub",Map.of("sub",subject),Long.class);
   if(actor!=null){var row=repo.lock(actor);if(!Boolean.TRUE.equals(row.get("password_login"))||password==null||password.isBlank()||!passwords.matches(password,(String)row.get("password_hash"))||!"ACTIVE".equals(row.get("status"))||Boolean.TRUE.equals(row.get("registration_pending"))||!email.equals(row.get("email")))throw invalid();
    if((!ids.isEmpty()&&ids.get(0).longValue()!=actor.longValue())||row.get("google_subject")!=null)throw conflict();
    repo.jdbc().update("UPDATE users SET google_subject=:sub,email_verified_at=CURRENT_TIMESTAMP(6) WHERE user_id=:id",Map.of("id",actor,"sub",subject));audit.record(actor,"GOOGLE_LINKED","users",actor,"Google linked after password verification");return actor;
   }
   if(!ids.isEmpty()){long id=ids.get(0);var row=repo.lock(id);if(!"ACTIVE".equals(row.get("status"))||!Boolean.TRUE.equals(row.get("is_active")))throw new ResponseStatusException(HttpStatus.FORBIDDEN,"This account is unavailable. Contact support or use the suspension review process.");return id;}
   if(users.findByEmail(email).isPresent())throw conflict();
   String name=Optional.ofNullable(jwt.getClaimAsString("name")).filter(n->!n.isBlank()).orElse("Google user");if(name.length()>100)name=name.substring(0,100);
   users.createUser(name,email,passwords.encode(tokens.newRefreshToken()));long id=users.findByEmail(email).orElseThrow().id();users.addTenantRole(id);users.markSelfRegistered(id);
   repo.jdbc().update("UPDATE users SET google_subject=:sub,password_login=FALSE,email_verified_at=CURRENT_TIMESTAMP(6) WHERE user_id=:id",Map.of("id",id,"sub",subject));audit.record(id,"GOOGLE_REGISTERED","users",id,"Account created with verified Google identity");return id;
  });}catch(DuplicateKeyException ex){throw conflict();}
 }
 static void validate(Jwt jwt,String audience,String nonce){
  if(!Set.of("https://accounts.google.com","accounts.google.com").contains(jwt.getClaimAsString("iss"))||!jwt.getAudience().contains(audience)||jwt.getExpiresAt()==null||!jwt.getExpiresAt().isAfter(Instant.now())||jwt.getIssuedAt()==null||jwt.getIssuedAt().isAfter(Instant.now().plusSeconds(60))||jwt.getSubject()==null||jwt.getSubject().isBlank()||!nonce.equals(jwt.getClaimAsString("nonce"))||!Boolean.TRUE.equals(jwt.getClaimAsBoolean("email_verified"))||jwt.getClaimAsString("email")==null||jwt.getClaimAsString("email").length()>254)throw new IllegalArgumentException("Invalid Google identity");
  String azp=jwt.getClaimAsString("azp");if((jwt.getAudience().size()>1&&azp==null)||(azp!=null&&!audience.equals(azp)))throw new IllegalArgumentException("Invalid authorized party");
 }
 private ResponseStatusException conflict(){return new ResponseStatusException(HttpStatus.CONFLICT,"Use your existing sign-in method first, then connect Google from My profile. Accounts are never linked by email alone.");}
 private ResponseStatusException invalid(){return new ResponseStatusException(HttpStatus.UNAUTHORIZED,"Google sign-in could not be verified. Please try again.");}
}
