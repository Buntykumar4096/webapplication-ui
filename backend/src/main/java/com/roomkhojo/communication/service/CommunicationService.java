package com.roomkhojo.communication.service;

import java.util.*;
import java.time.*;
import java.util.concurrent.ConcurrentHashMap;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.*;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.jdbc.core.namedparam.*;
import org.springframework.jdbc.support.GeneratedKeyHolder;
import com.roomkhojo.auth.repository.AuthRepository;
import com.roomkhojo.auth.service.TokenService;
import com.roomkhojo.communication.repository.CommunicationRepository;

@Service
public class CommunicationService {
 private final NamedParameterJdbcTemplate jdbc;
 public NamedParameterJdbcTemplate jdbc(){return jdbc;}
 private final AuthRepository users;private final TokenService tokens;private final ApplicationEventPublisher events;private final CommunicationPresence presence;
 private final Map<Long,long[]> limits=new ConcurrentHashMap<>();
 public record Event(long user,Map<String,Object> data){}
 public CommunicationService(CommunicationRepository repository,AuthRepository users,TokenService tokens,ApplicationEventPublisher events,CommunicationPresence presence){this.jdbc=repository.jdbc();this.users=users;this.tokens=tokens;this.events=events;this.presence=presence;}
 private ResponseStatusException bad(String message){return new ResponseStatusException(HttpStatus.BAD_REQUEST,message);}
 public void active(long user){if(!users.isActive(user))throw new ResponseStatusException(HttpStatus.FORBIDDEN,"Account unavailable");}
 public void limit(long user){active(user);long now=System.currentTimeMillis()/60000; synchronized(limits){if(limits.size()>10000)limits.entrySet().removeIf(e->e.getValue()[0]<now);long[] bucket=limits.computeIfAbsent(user,k->new long[]{now,0});if(bucket[0]!=now){bucket[0]=now;bucket[1]=0;}if(++bucket[1]>90)throw new ResponseStatusException(HttpStatus.TOO_MANY_REQUESTS,"Please slow down and try again shortly");}}
 public void changed(long user,long conversation){var data=Map.<String,Object>of("type","changed","conversationId",conversation);afterCommit(()->events.publishEvent(new Event(user,data)));}
 private void afterCommit(Runnable action){if(TransactionSynchronizationManager.isSynchronizationActive())TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization(){@Override public void afterCommit(){action.run();}});else action.run();}
 public Map<String,Object> member(long user,long conversation,boolean lock){
  active(user);var rows=jdbc.queryForList("SELECT c.* FROM conversations c WHERE c.conversation_id=:id AND (c.owner_id=:user OR c.seeker_id=:user)"+(lock?" FOR UPDATE":""),Map.of("id",conversation,"user",user));
  if(rows.isEmpty())throw new ResponseStatusException(HttpStatus.NOT_FOUND,"Conversation unavailable");var result=new HashMap<String,Object>(rows.get(0));
  result.putAll(jdbc.queryForMap("SELECT title,negotiable,status availability,availability_status vacancyStatus,advance_enquiries advanceEnquiries,is_active listingActive,moderation_status moderationStatus FROM properties WHERE property_id=:id",Map.of("id",number(result,"property_id"))));return result;
 }
 public long other(Map<String,Object> c,long user){return number(c,"owner_id")==user?number(c,"seeker_id"):number(c,"owner_id");}
 public static long number(Map<String,Object> row,String key){return ((Number)row.get(key)).longValue();}
 private void canSend(long user,long conversation,Map<String,Object> c){
  if(number(c,"seeker_id")==user&&("OCCUPIED".equals(c.get("vacancyStatus"))||("UPCOMING_VACANCY".equals(c.get("vacancyStatus"))&&!Boolean.TRUE.equals(c.get("advanceEnquiries")))))throw bad("Advance enquiries are not enabled for this room");
  active(other(c,user));if(!Boolean.TRUE.equals(c.get("listingActive"))||!"APPROVED".equals(c.get("moderationStatus")))throw bad("This listing is unavailable");
  if(jdbc.queryForObject("SELECT COUNT(*) FROM conversation_members WHERE conversation_id=:id AND blocked=TRUE",Map.of("id",conversation),Integer.class)>0)throw new ResponseStatusException(HttpStatus.FORBIDDEN,"Messaging is blocked in this conversation");
 }
 private long insert(String sql,MapSqlParameterSource p,String column){var key=new GeneratedKeyHolder();jdbc.update(sql,p,key,new String[]{column});return Objects.requireNonNull(key.getKey()).longValue();}
 @Transactional(isolation=org.springframework.transaction.annotation.Isolation.READ_COMMITTED) public long start(long user,long room){
  limit(user);var roomParam=Map.of("room",room);String eligible="SELECT owner_user_id FROM properties WHERE property_id=:room AND is_active=TRUE AND status='PUBLISHED' AND moderation_status='APPROVED' AND (availability_status='AVAILABLE_NOW' OR (availability_status='UPCOMING_VACANCY' AND advance_enquiries=TRUE))";
  var rooms=jdbc.queryForList(eligible,roomParam);if(rooms.isEmpty())throw new ResponseStatusException(HttpStatus.NOT_FOUND,"Room unavailable");long owner=number(rooms.get(0),"owner_user_id");active(owner);if(owner==user)throw bad("You cannot chat with yourself");
  var p=Map.of("room",room,"owner",owner,"user",user);String existing="SELECT conversation_id FROM conversations WHERE property_id=:room AND owner_id=:owner AND seeker_id=:user";
  var found=jdbc.queryForList(existing,p,Long.class);if(!found.isEmpty())return found.get(0);
  // Only first creation takes the room lock. Reopening a conversation never rewrites member rows.
  var locked=jdbc.queryForList(eligible+" FOR UPDATE",roomParam);if(locked.isEmpty()||number(locked.get(0),"owner_user_id")!=owner)throw new ResponseStatusException(HttpStatus.CONFLICT,"Listing changed. Please try again.");
  found=jdbc.queryForList(existing,p,Long.class);if(!found.isEmpty())return found.get(0);
  long id=insert("INSERT INTO conversations(property_id,owner_id,seeker_id) VALUES (:room,:owner,:user)",new MapSqlParameterSource().addValues(p),"conversation_id");
  for(long participant:new long[]{user,owner})jdbc.update("INSERT INTO conversation_members(conversation_id,user_id) VALUES (:id,:user)",Map.of("id",id,"user",participant));return id;
 }
 @Transactional(readOnly=true,isolation=org.springframework.transaction.annotation.Isolation.READ_COMMITTED) public List<Map<String,Object>> inbox(long user,String search,Long room,boolean unread,boolean archived,int page){
  active(user);if(search.length()>100||page<0||page>1000)throw bad("Invalid search or page");
  var p=new MapSqlParameterSource("user",user).addValue("q","%"+search+"%").addValue("room",room).addValue("archive",archived).addValue("offset",page*30);
  return jdbc.queryForList("""
   SELECT c.conversation_id id,c.property_id roomId,p.title roomTitle,p.category roomType,p.monthly_rent_paise rent,p.negotiable,
   u.display_name participantName,u.user_id participantId,m.muted,m.blocked,m.archived,
   (SELECT i.property_image_id FROM property_images i WHERE i.property_id=p.property_id AND i.status='ACTIVE' ORDER BY i.sort_order LIMIT 1) imageId,
   (SELECT IF(x.offer_id IS NULL,x.body,'Rent offer') FROM chat_messages x WHERE x.conversation_id=c.conversation_id AND x.expires_at>CURRENT_TIMESTAMP(6) ORDER BY x.message_id DESC LIMIT 1) latestMessage,
   (SELECT MAX(x.created_at) FROM chat_messages x WHERE x.conversation_id=c.conversation_id AND x.expires_at>CURRENT_TIMESTAMP(6)) latestAt,
   (SELECT COUNT(*) FROM chat_messages x WHERE x.conversation_id=c.conversation_id AND x.sender_id<>:user AND x.seen_at IS NULL AND x.expires_at>CURRENT_TIMESTAMP(6)) unreadCount
   FROM conversations c JOIN conversation_members m ON m.conversation_id=c.conversation_id AND m.user_id=:user
   JOIN properties p ON p.property_id=c.property_id JOIN users u ON u.user_id=IF(c.owner_id=:user,c.seeker_id,c.owner_id)
   WHERE m.archived=:archive AND (:room IS NULL OR c.property_id=:room) AND (u.display_name LIKE :q OR p.title LIKE :q)
   """+(unread?" HAVING unreadCount>0":"")+" ORDER BY COALESCE(latestAt,c.created_at) DESC LIMIT 30 OFFSET :offset",p);
 }
 @Transactional(isolation=org.springframework.transaction.annotation.Isolation.READ_COMMITTED) public Map<String,Object> messages(long user,long id,Long before){
  var c=member(user,id,true);var p=new MapSqlParameterSource("id",id).addValue("user",user).addValue("before",before);
  int delivered=jdbc.update("UPDATE chat_messages SET delivered_at=COALESCE(delivered_at,CURRENT_TIMESTAMP(6)) WHERE conversation_id=:id AND sender_id<>:user AND expires_at>CURRENT_TIMESTAMP(6) AND delivered_at IS NULL",p);
  var rows=jdbc.queryForList("SELECT message_id id,sender_id senderId,client_id clientId,body,offer_id offerId,created_at createdAt,expires_at expiresAt,delivered_at deliveredAt,seen_at seenAt FROM chat_messages WHERE conversation_id=:id AND expires_at>CURRENT_TIMESTAMP(6) AND (:before IS NULL OR message_id<:before) ORDER BY message_id DESC LIMIT 30",p);Collections.reverse(rows);
  var metadata=new HashMap<String,Object>();metadata.put("ownerId",number(c,"owner_id"));metadata.put("roomId",number(c,"property_id"));metadata.put("roomTitle",c.get("title"));metadata.put("negotiable",c.get("negotiable"));metadata.put("participantId",other(c,user));metadata.put("online",presence.online(other(c,user)));
  metadata.put("settings",jdbc.queryForMap("SELECT archived,muted,blocked FROM conversation_members WHERE conversation_id=:id AND user_id=:user",p));metadata.put("items",rows);var offerIds=rows.stream().map(r->r.get("offerId")).filter(Objects::nonNull).toList();
  var messageOffers=offerIds.isEmpty()?List.of():jdbc.queryForList("SELECT o.offer_id id,o.conversation_id conversationId,c.property_id roomId,p.title roomTitle,o.proposer_id proposerId,o.parent_id parentId,o.amount_paise amountPaise,o.move_in moveIn,o.stay_months stayMonths,o.remarks,CASE WHEN o.status='PENDING' AND o.valid_until<=CURRENT_TIMESTAMP(6) THEN 'EXPIRED' ELSE o.status END status,o.version,o.created_at createdAt,o.valid_until validUntil FROM rent_offers o JOIN conversations c ON c.conversation_id=o.conversation_id JOIN properties p ON p.property_id=c.property_id WHERE o.offer_id IN (:ids) AND o.conversation_id=:conversation AND o.expires_at>CURRENT_TIMESTAMP(6)",new MapSqlParameterSource("ids",offerIds).addValue("conversation",id));metadata.put("offers",messageOffers);if(delivered>0)changed(other(c,user),id);return metadata;
 }
 private String client(String key){try{return UUID.fromString(key).toString();}catch(Exception ex){throw bad("Invalid request identifier");}}
 @Transactional(isolation=org.springframework.transaction.annotation.Isolation.READ_COMMITTED) public long send(long user,long id,String body,String key){
  limit(user);var c=member(user,id,true);canSend(user,id,c);key=client(key);if(body==null||body.isBlank()||body.length()>2000)throw bad("Write a message of 1 to 2000 characters");
  var old=jdbc.queryForList("SELECT message_id,conversation_id FROM chat_messages WHERE sender_id=:user AND client_id=:key",Map.of("user",user,"key",key));if(!old.isEmpty()){if(number(old.get(0),"conversation_id")!=id)throw bad("Request identifier already used");return number(old.get(0),"message_id");}
  long message=insert("INSERT INTO chat_messages(conversation_id,sender_id,client_id,body) VALUES (:id,:user,:key,:body)",new MapSqlParameterSource("id",id).addValue("user",user).addValue("key",key).addValue("body",body.trim()),"message_id");
  jdbc.update("UPDATE conversation_members SET archived=FALSE WHERE conversation_id=:id",Map.of("id",id));notifyUser(other(c,user),id,"MESSAGE","New message");changed(user,id);return message;
 }
 @Transactional(isolation=org.springframework.transaction.annotation.Isolation.READ_COMMITTED) public void read(long user,long id,long through){var c=member(user,id,true);var p=Map.of("user",user,"id",id,"through",through);int seen=jdbc.update("UPDATE chat_messages SET delivered_at=COALESCE(delivered_at,CURRENT_TIMESTAMP(6)),seen_at=CURRENT_TIMESTAMP(6) WHERE conversation_id=:id AND sender_id<>:user AND message_id<=:through AND seen_at IS NULL AND expires_at>CURRENT_TIMESTAMP(6)",p);
  // Only clear the group when every currently visible message has been seen.
  jdbc.update("UPDATE communication_notifications SET read_at=COALESCE(read_at,CURRENT_TIMESTAMP(6)),unread_count=0,expires_at=LEAST(expires_at,CURRENT_TIMESTAMP(6)+INTERVAL 24 HOUR) WHERE user_id=:user AND conversation_id=:id AND kind='MESSAGE' AND NOT EXISTS(SELECT 1 FROM chat_messages WHERE conversation_id=:id AND sender_id<>:user AND seen_at IS NULL AND expires_at>CURRENT_TIMESTAMP(6))",p);if(seen>0){changed(user,id);changed(other(c,user),id);}
 }
 @Transactional(isolation=org.springframework.transaction.annotation.Isolation.READ_COMMITTED) public void settings(long user,long id,boolean archive,boolean mute,boolean block){member(user,id,true);jdbc.update("UPDATE conversation_members SET archived=:a,muted=:m,blocked=:b WHERE conversation_id=:id AND user_id=:user",Map.of("id",id,"user",user,"a",archive,"m",mute,"b",block));if(mute||block)jdbc.update("DELETE q FROM communication_push_queue q JOIN push_subscriptions s ON s.subscription_id=q.subscription_id WHERE s.user_id=:user AND q.conversation_id=:id",Map.of("user",user,"id",id));changed(user,id);}
 @Transactional(isolation=org.springframework.transaction.annotation.Isolation.READ_COMMITTED) public void report(long user,long id,String reason){limit(user);var c=member(user,id,false);if(reason==null||reason.trim().length()<10||reason.length()>1000)throw bad("Explain the report in 10 to 1000 characters");jdbc.update("INSERT INTO feedback(user_id,property_id,category,message) VALUES (:user,:room,'OWNER_COMPLAINT',:body)",Map.of("user",user,"room",number(c,"property_id"),"body","Chat report #"+id+" about user #"+other(c,user)+": "+reason));}
 void notifyUser(long user,long id,String kind,String title){
  var p=Map.of("user",user,"id",id,"kind",kind,"title",title);
  var preferences=jdbc.queryForList("SELECT messages,offers FROM communication_preferences WHERE user_id=:user",p);if(!preferences.isEmpty()&&!Boolean.TRUE.equals(preferences.get(0).get(kind.equals("MESSAGE")?"messages":"offers"))){changed(user,id);return;}
  jdbc.update("DELETE FROM communication_notifications WHERE user_id=:user AND conversation_id=:id AND kind=:kind AND expires_at<=CURRENT_TIMESTAMP(6)",p);
  jdbc.update("INSERT INTO communication_notifications(user_id,conversation_id,kind,title) VALUES (:user,:id,:kind,:title) ON DUPLICATE KEY UPDATE title=:title,unread_count=IF(read_at IS NULL,unread_count+1,1),read_at=NULL",p);
  if(!presence.viewing(user,id))jdbc.update("""
   INSERT INTO communication_push_queue(subscription_id,conversation_id,kind,title)
   SELECT s.subscription_id,:id,:kind,:title FROM push_subscriptions s JOIN communication_preferences p ON p.user_id=s.user_id JOIN conversation_members m ON m.user_id=s.user_id AND m.conversation_id=:id
   WHERE s.user_id=:user AND p.push_enabled=TRUE AND m.muted=FALSE AND m.blocked=FALSE AND ((:kind='MESSAGE' AND p.messages=TRUE) OR (:kind='OFFER' AND p.offers=TRUE))
   ON DUPLICATE KEY UPDATE title=:title
   """,p);changed(user,id);
 }
 public void notifyProperty(long user,long room,String eventKey,String title,boolean owner){
  var p=new MapSqlParameterSource("user",user).addValue("room",room).addValue("key",eventKey).addValue("title",title).addValue("url",owner?"/profile":"/rooms/"+room);
  int inserted=jdbc.update("INSERT IGNORE INTO communication_notifications(user_id,property_id,event_key,link_url,kind,title) SELECT :user,:room,:key,:url,'VACANCY',:title FROM users WHERE user_id=:user AND status='ACTIVE' AND is_active=TRUE",p);
  if(inserted==0)return;
  jdbc.update("INSERT IGNORE INTO communication_push_queue(subscription_id,property_id,event_key,link_url,kind,title) SELECT s.subscription_id,:room,:key,:url,'VACANCY',:title FROM push_subscriptions s JOIN communication_preferences p ON p.user_id=s.user_id WHERE s.user_id=:user AND p.push_enabled=TRUE",p);
  changed(user,0);
 }
 @Transactional(readOnly=true,isolation=org.springframework.transaction.annotation.Isolation.READ_COMMITTED) public List<Map<String,Object>> notifications(long user,int page){active(user);if(page<0||page>1000)throw bad("Invalid page");return jdbc.queryForList("SELECT notification_id id,conversation_id conversationId,property_id roomId,link_url url,kind,title,CASE WHEN kind='MESSAGE' AND read_at IS NULL THEN (SELECT COUNT(*) FROM chat_messages m WHERE m.conversation_id=communication_notifications.conversation_id AND m.sender_id<>:user AND m.seen_at IS NULL AND m.expires_at>CURRENT_TIMESTAMP(6)) ELSE unread_count END unreadCount,read_at readAt,created_at createdAt,expires_at expiresAt FROM communication_notifications WHERE user_id=:user AND expires_at>CURRENT_TIMESTAMP(6) ORDER BY notification_id DESC LIMIT 30 OFFSET :offset",Map.of("user",user,"offset",page*30));}
 @Transactional(isolation=org.springframework.transaction.annotation.Isolation.READ_COMMITTED) public void notificationAction(long user,Long id,boolean delete){active(user);var p=new MapSqlParameterSource("user",user).addValue("id",id);if(delete&&id==null)throw bad("Choose a notification");jdbc.update(delete?"DELETE FROM communication_notifications WHERE user_id=:user AND notification_id=:id":"UPDATE communication_notifications SET read_at=COALESCE(read_at,CURRENT_TIMESTAMP(6)),unread_count=0,expires_at=LEAST(expires_at,CURRENT_TIMESTAMP(6)+INTERVAL 24 HOUR) WHERE user_id=:user AND (:id IS NULL OR notification_id=:id)",p);changed(user,0);}
 @Transactional(readOnly=true,isolation=org.springframework.transaction.annotation.Isolation.READ_COMMITTED) public Map<String,Object> counts(long user){active(user);return jdbc.queryForMap("SELECT (SELECT COUNT(*) FROM chat_messages m JOIN conversations c ON c.conversation_id=m.conversation_id WHERE (c.owner_id=:user OR c.seeker_id=:user) AND m.sender_id<>:user AND m.seen_at IS NULL AND m.expires_at>CURRENT_TIMESTAMP(6)) messages,(SELECT COUNT(*) FROM communication_notifications WHERE user_id=:user AND read_at IS NULL AND expires_at>CURRENT_TIMESTAMP(6) AND (kind<>'MESSAGE' OR EXISTS(SELECT 1 FROM chat_messages m WHERE m.conversation_id=communication_notifications.conversation_id AND m.sender_id<>:user AND m.seen_at IS NULL AND m.expires_at>CURRENT_TIMESTAMP(6)))) notifications",Map.of("user",user));}
 @Transactional(isolation=org.springframework.transaction.annotation.Isolation.READ_COMMITTED) public Map<String,Object> preferences(long user){active(user);jdbc.update("INSERT IGNORE INTO communication_preferences(user_id) VALUES (:user)",Map.of("user",user));return jdbc.queryForMap("SELECT messages,offers,push_enabled pushEnabled,previews FROM communication_preferences WHERE user_id=:user",Map.of("user",user));}
 @Transactional(isolation=org.springframework.transaction.annotation.Isolation.READ_COMMITTED) public void preferences(long user,boolean messages,boolean offers,boolean push,boolean previews){preferences(user);jdbc.update("UPDATE communication_preferences SET messages=:m,offers=:o,push_enabled=:p,previews=:v WHERE user_id=:user",Map.of("user",user,"m",messages,"o",offers,"p",push,"v",previews));changed(user,0);}
 @Transactional(isolation=org.springframework.transaction.annotation.Isolation.READ_COMMITTED) public String ticket(long user){active(user);String raw=tokens.newRefreshToken();jdbc.update("INSERT INTO communication_tickets(ticket_hash,user_id,expires_at) VALUES (:hash,:user,CURRENT_TIMESTAMP(6)+INTERVAL 30 SECOND)",Map.of("hash",tokens.hash(raw),"user",user));return raw;}
 @Transactional(isolation=org.springframework.transaction.annotation.Isolation.READ_COMMITTED) public long consumeTicket(String raw){String hash=tokens.hash(raw);var p=Map.of("hash",hash);var ids=jdbc.queryForList("SELECT user_id FROM communication_tickets WHERE ticket_hash=:hash AND expires_at>CURRENT_TIMESTAMP(6) FOR UPDATE",p,Long.class);if(ids.isEmpty())throw new ResponseStatusException(HttpStatus.UNAUTHORIZED);jdbc.update("DELETE FROM communication_tickets WHERE ticket_hash=:hash",p);active(ids.get(0));return ids.get(0);}
 @Transactional(readOnly=true,isolation=org.springframework.transaction.annotation.Isolation.READ_COMMITTED) public List<Map<String,Object>> offers(long user,Long conversation,String status,int page){return offers(user,conversation,null,status,page);}
 @Transactional(readOnly=true,isolation=org.springframework.transaction.annotation.Isolation.READ_COMMITTED) public List<Map<String,Object>> offers(long user,Long conversation,Long room,String status,int page){active(user);if(page<0||page>1000||!Set.of("","PENDING","COUNTERED","ACCEPTED","REJECTED","WITHDRAWN","EXPIRED").contains(status))throw bad("Invalid offer filter");if(conversation!=null)member(user,conversation,false);return jdbc.queryForList("""
  SELECT o.offer_id id,o.conversation_id conversationId,c.property_id roomId,p.title roomTitle,o.proposer_id proposerId,o.parent_id parentId,o.amount_paise amountPaise,o.move_in moveIn,o.stay_months stayMonths,o.remarks,
  CASE WHEN o.status='PENDING' AND o.valid_until<=CURRENT_TIMESTAMP(6) THEN 'EXPIRED' ELSE o.status END status,o.version,o.created_at createdAt,o.valid_until validUntil
  FROM rent_offers o JOIN conversations c ON c.conversation_id=o.conversation_id JOIN properties p ON p.property_id=c.property_id WHERE (c.owner_id=:user OR c.seeker_id=:user) AND o.expires_at>CURRENT_TIMESTAMP(6) AND (:id IS NULL OR o.conversation_id=:id) AND (:room IS NULL OR c.property_id=:room)
  HAVING (:status='' OR status=:status) ORDER BY o.offer_id DESC LIMIT 30 OFFSET :offset
  """,new MapSqlParameterSource("user",user).addValue("id",conversation).addValue("room",room).addValue("status",status).addValue("offset",page*30));}
 @Transactional(isolation=org.springframework.transaction.annotation.Isolation.READ_COMMITTED) public void expireOffer(long offer,long conversation){
  var p=Map.of("id",conversation,"offer",offer);var participants=jdbc.queryForList("SELECT owner_id,seeker_id FROM conversations WHERE conversation_id=:id FOR UPDATE",p);if(participants.isEmpty())return;
  if(jdbc.update("UPDATE rent_offers SET status='EXPIRED',version=version+1 WHERE offer_id=:offer AND conversation_id=:id AND status='PENDING' AND valid_until<=CURRENT_TIMESTAMP(6) AND expires_at>CURRENT_TIMESTAMP(6)",p)>0)for(String who:List.of("owner_id","seeker_id"))notifyUser(number(participants.get(0),who),conversation,"OFFER","Rent offer expired");
 }
 @Transactional(isolation=org.springframework.transaction.annotation.Isolation.READ_COMMITTED) public long offer(long user,long id,String action,Long previous,Integer version,long amount,LocalDate move,int months,String remarks,String key){
  limit(user);var c=member(user,id,true);canSend(user,id,c);key=client(key);var p=new MapSqlParameterSource("id",id).addValue("user",user).addValue("key",key);
  var duplicates=jdbc.queryForList("SELECT offer_id,conversation_id FROM rent_offers WHERE proposer_id=:user AND client_id=:key",p);if(!duplicates.isEmpty()){if(number(duplicates.get(0),"conversation_id")!=id)throw bad("Request identifier already used");return number(duplicates.get(0),"offer_id");}
  if(!Set.of("CREATE","COUNTER","ACCEPT","REJECT","WITHDRAW").contains(action))throw bad("Invalid action");
  if(action.equals("CREATE")||action.equals("COUNTER")){
   if(!Boolean.TRUE.equals(c.get("negotiable"))||!"PUBLISHED".equals(c.get("availability")))throw bad("Room is not currently open to rent offers");
   if(amount<=0||amount>1000000000||move==null||move.isBefore(LocalDate.now())||move.isAfter(LocalDate.now().plusYears(2))||months<1||months>120||remarks==null||remarks.length()>500)throw bad("Enter valid rent, move-in date, stay duration and remarks");
  }
  var expired=jdbc.queryForList("SELECT offer_id FROM rent_offers WHERE conversation_id=:id AND status='PENDING' AND valid_until<=CURRENT_TIMESTAMP(6) AND expires_at>CURRENT_TIMESTAMP(6)",p,Long.class);for(long expiredOffer:expired)expireOffer(expiredOffer,id);
  String next="";
  if(action.equals("CREATE")){if(number(c,"seeker_id")!=user)throw new ResponseStatusException(HttpStatus.FORBIDDEN,"Only seekers can start an offer");if(jdbc.queryForObject("SELECT COUNT(*) FROM rent_offers WHERE conversation_id=:id AND status='PENDING' AND expires_at>CURRENT_TIMESTAMP(6)",p,Integer.class)>0)throw new ResponseStatusException(HttpStatus.CONFLICT,"There is already an active offer");}
  else {
   p.addValue("offer",previous);var old=jdbc.queryForList("SELECT proposer_id,status,version FROM rent_offers WHERE offer_id=:offer AND conversation_id=:id AND expires_at>CURRENT_TIMESTAMP(6) FOR UPDATE",p);
   if(old.isEmpty())throw new ResponseStatusException(HttpStatus.NOT_FOUND,"Offer unavailable");var row=old.get(0);if(!"PENDING".equals(row.get("status"))||version==null||number(row,"version")!=version)throw new ResponseStatusException(HttpStatus.CONFLICT,"Offer changed or expired. Refresh first.");
   boolean proposer=number(row,"proposer_id")==user;if((action.equals("WITHDRAW")&&!proposer)||(!action.equals("WITHDRAW")&&proposer))throw new ResponseStatusException(HttpStatus.FORBIDDEN,"You cannot perform this action on your own offer");
   next=switch(action){case "COUNTER"->"COUNTERED";case "ACCEPT"->"ACCEPTED";case "REJECT"->"REJECTED";default->"WITHDRAWN";};p.addValue("status",next);jdbc.update("UPDATE rent_offers SET status=:status,version=version+1 WHERE offer_id=:offer",p);
  }
  long result=previous==null?0:previous;
  if(action.equals("CREATE")||action.equals("COUNTER")){
   p.addValue("parent",previous).addValue("amount",amount).addValue("move",java.sql.Date.valueOf(move)).addValue("months",months).addValue("remarks",remarks.trim());result=insert("INSERT INTO rent_offers(conversation_id,proposer_id,parent_id,client_id,amount_paise,move_in,stay_months,remarks) VALUES (:id,:user,:parent,:key,:amount,:move,:months,:remarks)",p,"offer_id");p.addValue("offer",result);
   jdbc.update("INSERT INTO chat_messages(conversation_id,sender_id,client_id,offer_id) VALUES (:id,:user,:key,:offer)",p);
  }
  notifyUser(other(c,user),id,"OFFER",action.equals("CREATE")?"New rent offer":action.equals("COUNTER")?"Counter offer":"Offer "+next.toLowerCase(Locale.ROOT));changed(user,id);return result;
 }
}
