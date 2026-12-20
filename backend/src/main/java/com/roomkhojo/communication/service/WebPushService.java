package com.roomkhojo.communication.service;
import java.util.*;import java.net.URI;import java.net.http.*;import java.time.Duration;import java.nio.charset.StandardCharsets;
import org.springframework.stereotype.Service;import org.springframework.beans.factory.annotation.Value;import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.transaction.annotation.Transactional;
import com.roomkhojo.auth.service.TokenService;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.web.server.ResponseStatusException;import org.springframework.http.HttpStatus;
import nl.martijndwars.webpush.AbstractPushService;import nl.martijndwars.webpush.Notification;
@Service public class WebPushService {
 private final CommunicationService comm;private final TokenService tokens;private final CommunicationPresence presence;private final ObjectMapper json;private final String key;private final EncryptedPush sender;
 private static class EncryptedPush extends AbstractPushService<EncryptedPush>{EncryptedPush(String key,String secret,String subject)throws Exception{super(key,secret,subject);} nl.martijndwars.webpush.HttpRequest request(Notification notification)throws Exception{return prepareRequest(notification,nl.martijndwars.webpush.Encoding.AES128GCM);}}
 private final HttpClient http=HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(5)).followRedirects(HttpClient.Redirect.NEVER).build();
 public WebPushService(CommunicationService comm,TokenService tokens,CommunicationPresence presence,ObjectMapper json,@Value("${VAPID_PUBLIC_KEY:}") String key,@Value("${VAPID_PRIVATE_KEY:}") String secret,@Value("${VAPID_SUBJECT:}") String subject)throws Exception{
  this.comm=comm;this.tokens=tokens;this.presence=presence;this.json=json;this.key=key;
  if(key.isBlank()||secret.isBlank()||subject.isBlank())sender=null;else{java.security.Security.addProvider(new org.bouncycastle.jce.provider.BouncyCastleProvider());sender=new EncryptedPush(key,secret,subject);}
 }
 public String publicKey(){return sender==null?"":key;}
 public static boolean endpointAllowed(String endpoint){try{URI u=URI.create(endpoint);String h=u.getHost();if(!"https".equals(u.getScheme())||u.getUserInfo()!=null||(u.getPort()!=-1&&u.getPort()!=443)||u.getFragment()!=null||h==null)return false;return Set.of("fcm.googleapis.com","updates.push.services.mozilla.com","web.push.apple.com").contains(h)||h.endsWith(".notify.windows.com");}catch(Exception ex){return false;}}
 @Transactional public String subscribe(long user,String endpoint,String publicKey,String auth){
  comm.active(user);if(sender==null)throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE,"Web Push is not configured; in-app notifications still work");
  try{if(!endpointAllowed(endpoint)||Base64.getUrlDecoder().decode(publicKey).length!=65||Base64.getUrlDecoder().decode(auth).length!=16)throw new IllegalArgumentException();}catch(Exception ex){throw new ResponseStatusException(HttpStatus.BAD_REQUEST,"Invalid browser push subscription");}
  String hash=tokens.hash(endpoint),binding=tokens.hash(tokens.newRefreshToken());var p=Map.of("user",user,"endpoint",endpoint,"hash",hash,"key",publicKey,"auth",auth,"binding",binding);
  if(comm.jdbc().queryForObject("SELECT COUNT(*) FROM push_subscriptions WHERE user_id=:user",p,Integer.class)>=10)comm.jdbc().update("DELETE FROM push_subscriptions WHERE user_id=:user ORDER BY subscription_id LIMIT 1",p);
  // Account switching invalidates old queued notifications before rebinding this browser.
  comm.jdbc().update("DELETE q FROM communication_push_queue q JOIN push_subscriptions s ON s.subscription_id=q.subscription_id WHERE s.endpoint_hash=:hash",p);
  comm.jdbc().update("INSERT INTO push_subscriptions(user_id,endpoint_hash,endpoint,p256dh,auth,device_token) VALUES (:user,:hash,:endpoint,:key,:auth,:binding) ON DUPLICATE KEY UPDATE user_id=:user,p256dh=:key,auth=:auth,device_token=:binding",p);return binding;
 }
 @Transactional public void unsubscribe(long user,String endpoint){comm.jdbc().update("DELETE FROM push_subscriptions WHERE user_id=:user AND endpoint_hash=:hash",Map.of("user",user,"hash",tokens.hash(endpoint)));}
 @Scheduled(fixedDelay=15000,initialDelay=30000) public void deliver(){if(sender==null)return;
  var rows=comm.jdbc().queryForList("""
   SELECT q.*,s.user_id,s.endpoint,s.p256dh,s.auth,s.device_token,p.previews FROM communication_push_queue q JOIN push_subscriptions s ON s.subscription_id=q.subscription_id JOIN users u ON u.user_id=s.user_id JOIN communication_preferences p ON p.user_id=s.user_id LEFT JOIN conversation_members m ON m.conversation_id=q.conversation_id AND m.user_id=s.user_id
   WHERE q.next_attempt<=CURRENT_TIMESTAMP(6) AND q.attempts<3 AND q.expires_at>CURRENT_TIMESTAMP(6) AND EXISTS(SELECT 1 FROM communication_notifications n WHERE n.user_id=s.user_id AND ((q.kind='VACANCY' AND n.event_key=q.event_key) OR (q.kind<>'VACANCY' AND n.conversation_id=q.conversation_id)) AND n.kind=q.kind AND n.read_at IS NULL AND n.expires_at>CURRENT_TIMESTAMP(6)) AND u.status='ACTIVE' AND u.is_active=TRUE AND p.push_enabled=TRUE AND (q.kind='VACANCY' OR (m.muted=FALSE AND m.blocked=FALSE AND ((q.kind='MESSAGE' AND p.messages=TRUE) OR (q.kind='OFFER' AND p.offers=TRUE)))) ORDER BY q.delivery_id LIMIT 20
   """,Map.of());
  for(var row:rows){long id=CommunicationService.number(row,"delivery_id"),user=CommunicationService.number(row,"user_id"),conversation=row.get("conversation_id")==null?0:CommunicationService.number(row,"conversation_id");var p=Map.of("id",id);
   if(conversation>0&&presence.viewing(user,conversation)){comm.jdbc().update("DELETE FROM communication_push_queue WHERE delivery_id=:id",p);continue;}
   int status=0;try{
    String endpoint=(String)row.get("endpoint");if(!endpointAllowed(endpoint))status=410;else{
     String payload=json.writeValueAsString(Map.of("title","Kamrawala","body",Boolean.TRUE.equals(row.get("previews"))?row.get("title"):"You have a new update","url",row.get("link_url")==null?"/messages?conversation="+conversation:row.get("link_url"),"tag",row.get("event_key")==null?"conversation-"+conversation:row.get("event_key"),"deviceToken",row.get("device_token")));
     var prepared=sender.request(new Notification(endpoint,(String)row.get("p256dh"),(String)row.get("auth"),payload.getBytes(StandardCharsets.UTF_8),60));
     var request=HttpRequest.newBuilder(URI.create(prepared.getUrl())).timeout(Duration.ofSeconds(5));prepared.getHeaders().forEach(request::header);
     status=http.send(request.POST(HttpRequest.BodyPublishers.ofByteArray(prepared.getBody())).build(),HttpResponse.BodyHandlers.discarding()).statusCode();
    }
   }catch(Exception ignored){}
   if(status==404||status==410)comm.jdbc().update("DELETE FROM push_subscriptions WHERE subscription_id=:id",Map.of("id",row.get("subscription_id")));
   else if(status>=200&&status<300)comm.jdbc().update("DELETE FROM communication_push_queue WHERE delivery_id=:id",p);
   else comm.jdbc().update("UPDATE communication_push_queue SET attempts=attempts+1,next_attempt=CURRENT_TIMESTAMP(6)+INTERVAL 5 MINUTE WHERE delivery_id=:id",p);
  }
 }
}
