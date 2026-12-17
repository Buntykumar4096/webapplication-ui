package com.roomkhojo.admin.service;
import java.util.*;
import org.springframework.stereotype.Component;
import org.springframework.boot.ApplicationRunner;
import org.springframework.boot.ApplicationArguments;
import org.springframework.core.env.Environment;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.transaction.support.TransactionTemplate;
import com.roomkhojo.admin.repository.AdminRepository;
import com.roomkhojo.auth.repository.AuthRepository;
@Component
public class AdminBootstrap implements ApplicationRunner {
 private final Environment env;private final AdminRepository repository;private final AuthRepository users;private final PasswordEncoder passwords;private final TransactionTemplate tx;
 public AdminBootstrap(Environment env,AdminRepository repository,AuthRepository users,PasswordEncoder passwords,TransactionTemplate tx){this.env=env;this.repository=repository;this.users=users;this.passwords=passwords;this.tx=tx;}
 @Override public void run(ApplicationArguments args){
  boolean create=env.getProperty("admin.provision",Boolean.class,false),recover=env.getProperty("admin.recover",Boolean.class,false);
  if(!create&&!recover)return;
  String email=env.getRequiredProperty("ADMIN_INITIAL_EMAIL").toLowerCase(Locale.ROOT).trim(),password=env.getRequiredProperty("ADMIN_INITIAL_PASSWORD");
  if(!email.matches("[^@\\s]+@[^@\\s]+\\.[^@\\s]+")||password.length()<10||password.getBytes(java.nio.charset.StandardCharsets.UTF_8).length>72)throw new IllegalArgumentException("Valid email and a 10-character to 72-byte password required");
  tx.executeWithoutResult(status->{
   repository.lockAdministration();
   if(create&&repository.jdbc().queryForObject("SELECT COUNT(*) FROM user_roles ur JOIN roles r ON r.role_id=ur.role_id WHERE r.role_code='SUPER_ADMIN'",Map.of(),Integer.class)>0)throw new IllegalStateException("Super Admin already provisioned. Use offline recovery.");
   var existing=users.findByEmail(email);
   if(recover&&(existing.isEmpty()||!repository.superAdmin(existing.get().id())))throw new IllegalStateException("Existing Super Admin email required");
   if(existing.isEmpty())users.createUser(env.getProperty("ADMIN_INITIAL_NAME","Website owner"),email,passwords.encode(password));
   long id=users.findByEmail(email).orElseThrow().id();
   repository.jdbc().update("UPDATE users SET password_hash=:password,status='ACTIVE' WHERE user_id=:id",Map.of("id",id,"password",passwords.encode(password)));
   repository.jdbc().update("INSERT IGNORE INTO user_roles(user_id,role_id) SELECT :id,role_id FROM roles WHERE role_code IN ('TENANT','SUPER_ADMIN')",Map.of("id",id));
   repository.jdbc().update("INSERT INTO admin_security(user_id) VALUES (:id) ON DUPLICATE KEY UPDATE totp_secret=NULL,totp_last_step=-1,must_change_password=FALSE",Map.of("id",id));
   repository.revoke(id);repository.audit(id,recover?"ADMIN_OFFLINE_RECOVERY":"ADMIN_BOOTSTRAPPED","users",id,null,"ACTIVE","Offline owner provisioning; MFA enrollment required");
  });
  System.out.println("Super Admin provisioned. Complete authenticator enrollment at /admin/login.");
 }
}
