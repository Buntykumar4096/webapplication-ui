package com.roomkhojo.auth.service;

import java.util.*;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;
import com.roomkhojo.auth.repository.AuthRepository;
import com.roomkhojo.admin.repository.AdminRepository;
import com.roomkhojo.admin.service.AdminAuthService;

@Service
public class SuspensionAppealService {
 private final AuthRepository users; private final AdminRepository repository; private final PasswordEncoder passwords; private final AdminAuthService auth;
 public SuspensionAppealService(AuthRepository users,AdminRepository repository,PasswordEncoder passwords,AdminAuthService auth){this.users=users;this.repository=repository;this.passwords=passwords;this.auth=auth;}
 public void limit(String email,String ip){auth.limit("appeal-ip:"+ip);auth.limit("appeal-email:"+email.trim().toLowerCase(Locale.ROOT));}
 private long verify(String email,String password){
  var user=users.findByEmail(email.trim().toLowerCase(Locale.ROOT)).orElseThrow(()->new ResponseStatusException(HttpStatus.UNAUTHORIZED,"Invalid credentials"));
  if(!passwords.matches(password,user.passwordHash()))throw new ResponseStatusException(HttpStatus.UNAUTHORIZED,"Invalid credentials");
  if(repository.jdbc().queryForObject("SELECT COUNT(*) FROM admin_security WHERE user_id=:id",Map.of("id",user.id()),Integer.class)>0)throw new ResponseStatusException(HttpStatus.FORBIDDEN,"Administrative accounts require Super Admin assistance");
  return user.id();
 }
 @Transactional
 public Map<String,Object> access(String email,String password,String message){
  long id=verify(email,password);var p=new org.springframework.jdbc.core.namedparam.MapSqlParameterSource("id",id);
  var user=repository.jdbc().queryForMap("SELECT status,block_reason reason FROM users WHERE user_id=:id FOR UPDATE",p);
  if(message!=null){
   if(!"BLOCKED".equals(user.get("status")))throw new ResponseStatusException(HttpStatus.CONFLICT,"Only suspended accounts can submit an appeal");
   if(message.trim().length()<20||message.length()>2000)throw new ResponseStatusException(HttpStatus.BAD_REQUEST,"Explain your request in 20 to 2000 characters");
   int pending=repository.jdbc().queryForObject("SELECT COUNT(*) FROM suspension_appeals WHERE user_id=:id AND status IN ('OPEN','IN_REVIEW')",p,Integer.class);
   if(pending>0)throw new ResponseStatusException(HttpStatus.CONFLICT,"An appeal is already pending. Check its status below.");
   p.addValue("message",message.trim());repository.jdbc().update("INSERT INTO suspension_appeals(user_id,message) VALUES (:id,:message)",p);
   repository.audit(id,"USER_SUSPENSION_APPEAL","users",id,"BLOCKED","BLOCKED","Account owner submitted an appeal");
  }
  var result=new HashMap<String,Object>();result.put("accountStatus",user.get("status"));result.put("suspensionReason",Objects.toString(user.get("reason"),""));
  result.put("appeals",repository.jdbc().queryForList("SELECT appeal_id id,message,status,response,created_at createdAt,updated_at updatedAt FROM suspension_appeals WHERE user_id=:id ORDER BY appeal_id DESC LIMIT 20",p));return result;
 }
}
