package com.roomkhojo.communication.service;
import java.util.*;import org.springframework.stereotype.Service;import org.springframework.scheduling.annotation.Scheduled;import org.springframework.transaction.annotation.Transactional;
@Service public class CommunicationRetention {
 private final CommunicationService comm;
 public CommunicationRetention(CommunicationService comm){this.comm=comm;}
 @org.springframework.context.event.EventListener(org.springframework.boot.context.event.ApplicationReadyEvent.class) public void ready(){clean();}
 @Scheduled(cron="0 0 * * * *") public void clean(){
  expireOffers();
  for(String table:List.of("communication_push_queue","communication_notifications","chat_messages","rent_offers","communication_tickets"))for(int batch=0;batch<10;batch++)if(comm.jdbc().update("DELETE FROM "+table+" WHERE expires_at<=CURRENT_TIMESTAMP(6) LIMIT 1000",Map.of())<1000)break;
  comm.jdbc().update("DELETE FROM communication_push_queue WHERE attempts>=3 OR NOT EXISTS(SELECT 1 FROM push_subscriptions s JOIN users u ON u.user_id=s.user_id WHERE s.subscription_id=communication_push_queue.subscription_id AND u.status='ACTIVE' AND u.is_active=TRUE) LIMIT 1000",Map.of());
  comm.jdbc().update("DELETE FROM conversations WHERE created_at<CURRENT_TIMESTAMP(6)-INTERVAL 1 HOUR AND NOT EXISTS(SELECT 1 FROM chat_messages m WHERE m.conversation_id=conversations.conversation_id) AND NOT EXISTS(SELECT 1 FROM rent_offers o WHERE o.conversation_id=conversations.conversation_id) LIMIT 1000",Map.of());
 }
 public void expireOffers(){
  var expired=comm.jdbc().queryForList("SELECT o.offer_id,c.owner_id,c.seeker_id,c.conversation_id FROM rent_offers o JOIN conversations c ON c.conversation_id=o.conversation_id WHERE o.status='PENDING' AND o.valid_until<=CURRENT_TIMESTAMP(6) AND o.expires_at>CURRENT_TIMESTAMP(6) LIMIT 1000",Map.of());
  for(var row:expired)comm.expireOffer(CommunicationService.number(row,"offer_id"),CommunicationService.number(row,"conversation_id"));
 }
}
