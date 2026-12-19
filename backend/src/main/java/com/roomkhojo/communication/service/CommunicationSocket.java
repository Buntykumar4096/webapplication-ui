package com.roomkhojo.communication.service;
import java.util.*;import java.util.concurrent.ConcurrentHashMap;
import org.springframework.stereotype.Component;import org.springframework.context.event.EventListener;import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.web.socket.*;import org.springframework.web.socket.handler.TextWebSocketHandler;
import com.fasterxml.jackson.databind.ObjectMapper;
@Component public class CommunicationSocket extends TextWebSocketHandler {
 private final CommunicationService service;private final CommunicationPresence presence;private final ObjectMapper json;
 private record Connection(WebSocketSession socket,long opened){}
 private final Map<String,Connection> sockets=new ConcurrentHashMap<>();private final Map<String,Long> users=new ConcurrentHashMap<>();private final Map<String,Long> viewed=new ConcurrentHashMap<>();private final Map<String,Long> lastTyping=new ConcurrentHashMap<>();
 public CommunicationSocket(CommunicationService service,CommunicationPresence presence,ObjectMapper json){this.service=service;this.presence=presence;this.json=json;}
 @Override public void afterConnectionEstablished(WebSocketSession s)throws Exception{if(sockets.size()>=500){s.close(CloseStatus.SERVICE_OVERLOAD);return;}s.setTextMessageSizeLimit(4096);sockets.put(s.getId(),new Connection(s,System.currentTimeMillis()));}
 private void send(WebSocketSession s,Map<String,Object> event){try{synchronized(s){if(s.isOpen())s.sendMessage(new TextMessage(json.writeValueAsString(event)));}}catch(Exception ex){close(s);}}
 private void presenceChanged(long user){
  try{var rows=service.jdbc().queryForList("SELECT conversation_id,IF(owner_id=:user,seeker_id,owner_id) recipient FROM conversations WHERE owner_id=:user OR seeker_id=:user ORDER BY conversation_id DESC LIMIT 500",Map.of("user",user));for(var row:rows)event(new CommunicationService.Event(CommunicationService.number(row,"recipient"),Map.of("type","presence","conversationId",CommunicationService.number(row,"conversation_id"),"online",presence.online(user))));}catch(Exception ignored){}
 }
 private void close(WebSocketSession s){try{s.close();}catch(Exception ignored){}remove(s);}
 private void remove(WebSocketSession s){Long user=users.remove(s.getId());viewed.remove(s.getId());lastTyping.remove(s.getId());sockets.remove(s.getId());presence.remove(s.getId());if(user!=null)presenceChanged(user);}
 @Override public void afterConnectionClosed(WebSocketSession s,CloseStatus status){remove(s);}
 @Override protected void handleTextMessage(WebSocketSession s,TextMessage message){try{
  var body=json.readTree(message.getPayload());String type=body.path("type").asText();Long user=users.get(s.getId());
  if(user==null){if(!type.equals("auth"))throw new IllegalArgumentException();long id=service.consumeTicket(body.path("ticket").asText());if(users.values().stream().filter(x->x==id).count()>=5)throw new IllegalArgumentException();users.put(s.getId(),id);presence.touch(s.getId(),id,0);send(s,Map.of("type","ready"));presenceChanged(id);return;}
  service.active(user);
  if(type.equals("view")){long conversation=body.path("conversationId").asLong();if(conversation>0)service.member(user,conversation,false);viewed.put(s.getId(),conversation);presence.touch(s.getId(),user,conversation);return;}
  if(type.equals("ping")){presence.touch(s.getId(),user,viewed.getOrDefault(s.getId(),0L));send(s,Map.of("type","pong"));return;}
  if(type.equals("typing")){long id=body.path("conversationId").asLong();long now=System.currentTimeMillis();if(now-lastTyping.getOrDefault(s.getId(),0L)<2000)return;lastTyping.put(s.getId(),now);service.limit(user);var c=service.member(user,id,false);if(service.jdbc().queryForObject("SELECT COUNT(*) FROM conversation_members WHERE conversation_id=:id AND blocked=TRUE",Map.of("id",id),Integer.class)==0)event(new CommunicationService.Event(service.other(c,user),Map.of("type","typing","conversationId",id)));return;}
  throw new IllegalArgumentException();
 }catch(Exception ex){close(s);}}
 @EventListener public void event(CommunicationService.Event event){for(var entry:users.entrySet())if(entry.getValue()==event.user()){var connection=sockets.get(entry.getKey());if(connection!=null)send(connection.socket(),event.data());}}
 @org.springframework.transaction.event.TransactionalEventListener public void revoked(com.roomkhojo.auth.service.IdentityService.SessionsRevoked event){for(var entry:users.entrySet())if(entry.getValue()==event.userId()){var c=sockets.get(entry.getKey());if(c!=null)close(c.socket());}}
 @Scheduled(fixedDelay=10000) public void sweep(){long now=System.currentTimeMillis();for(var c:sockets.values()){Long user=users.get(c.socket().getId());try{if(user==null){if(now-c.opened()>5000)close(c.socket());}else{service.active(user);if(now-c.opened()>1800000)close(c.socket());}}catch(Exception ex){close(c.socket());}}}
}
