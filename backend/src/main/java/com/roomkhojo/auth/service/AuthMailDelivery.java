package com.roomkhojo.auth.service;
import org.springframework.stereotype.Component;import org.springframework.scheduling.annotation.Async;import org.springframework.transaction.event.TransactionalEventListener;import java.util.Map;
import com.roomkhojo.auth.repository.IdentityRepository;import com.roomkhojo.common.audit.AuditRepository;
@Component public class AuthMailDelivery {
 public record Delivery(long userId,String email,String purpose,String code,String challenge){@Override public String toString(){return "Authentication email delivery";}}
 private final AuthMailService mail;private final IdentityRepository repo;private final AuditRepository audit;
 public AuthMailDelivery(AuthMailService mail,IdentityRepository repo,AuditRepository audit){this.mail=mail;this.repo=repo;this.audit=audit;}
 @Async("authMailExecutor") @TransactionalEventListener public void deliver(Delivery event){try{
  if(event.purpose().equals("GUIDANCE")){mail.guidance(event.email());return;}
  int current=repo.jdbc().queryForObject("SELECT COUNT(*) FROM auth_otps WHERE user_id=:id AND challenge=:challenge AND expires_at>CURRENT_TIMESTAMP(6)",Map.of("id",event.userId(),"challenge",event.challenge()),Integer.class);
  if(current==1)mail.otp(event.email(),event.purpose(),event.code());
 }catch(Exception ignored){audit.record(event.userId(),"AUTH_EMAIL_DELIVERY_FAILED","users",event.userId(),"Authentication email delivery unavailable; request a fresh code later");}}
}
