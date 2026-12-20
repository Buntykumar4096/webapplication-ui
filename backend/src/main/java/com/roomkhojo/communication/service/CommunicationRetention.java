package com.roomkhojo.communication.service;
import java.util.*;import org.springframework.stereotype.Service;import org.springframework.scheduling.annotation.Scheduled;import org.springframework.transaction.annotation.Transactional;
@Service public class CommunicationRetention {
 private final CommunicationService comm;
 private final com.roomkhojo.property.service.AvailabilityService vacancies;
 public CommunicationRetention(CommunicationService comm,com.roomkhojo.property.service.AvailabilityService vacancies){this.comm=comm;this.vacancies=vacancies;}
 @org.springframework.context.event.EventListener(org.springframework.boot.context.event.ApplicationReadyEvent.class) public void ready(){clean();}
 @Scheduled(cron="0 0 * * * *",zone="Asia/Kolkata") public void clean(){
  expireOffers();
  remindVacancies();
  for(String table:List.of("communication_push_queue","communication_notifications","chat_messages","rent_offers","communication_tickets","property_visit_requests"))for(int batch=0;batch<10;batch++)if(comm.jdbc().update("DELETE FROM "+table+" WHERE expires_at<=CURRENT_TIMESTAMP(6) LIMIT 1000",Map.of())<1000)break;
  comm.jdbc().update("DELETE FROM communication_push_queue WHERE attempts>=3 OR NOT EXISTS(SELECT 1 FROM push_subscriptions s JOIN users u ON u.user_id=s.user_id WHERE s.subscription_id=communication_push_queue.subscription_id AND u.status='ACTIVE' AND u.is_active=TRUE) LIMIT 1000",Map.of());
  comm.jdbc().update("DELETE FROM conversations WHERE created_at<CURRENT_TIMESTAMP(6)-INTERVAL 1 HOUR AND NOT EXISTS(SELECT 1 FROM chat_messages m WHERE m.conversation_id=conversations.conversation_id) AND NOT EXISTS(SELECT 1 FROM rent_offers o WHERE o.conversation_id=conversations.conversation_id) LIMIT 1000",Map.of());
 }
 public void remindVacancies(){
  for(int batch=0;batch<10;batch++){
   var today=com.roomkhojo.property.dto.response.AvailabilityResponse.today();
   var ids=comm.jdbc().queryForList("SELECT p.property_id FROM properties p JOIN users u ON u.user_id=p.owner_user_id WHERE p.is_active=TRUE AND p.status='PUBLISHED' AND p.moderation_status='APPROVED' AND p.availability_status='UPCOMING_VACANCY' AND u.is_active=TRUE AND u.status='ACTIVE' AND ((p.expected_availability_date<=:today AND p.vacancy_confirmation_version<>p.availability_version) OR (p.expected_availability_date>:today AND p.expected_availability_date<=:soon AND p.vacancy_reminder_version<>p.availability_version)) ORDER BY p.property_id LIMIT 500",Map.of("today",java.sql.Date.valueOf(today),"soon",java.sql.Date.valueOf(today.plusDays(3))),Long.class);
   for(long id:ids)vacancies.remind(id);if(ids.size()<500)break;
  }
  comm.jdbc().update("DELETE s FROM vacancy_subscriptions s JOIN properties p ON p.property_id=s.property_id WHERE p.is_active=FALSE OR p.status='DELETED'",Map.of());
 }
 public void expireOffers(){
  var expired=comm.jdbc().queryForList("SELECT o.offer_id,c.owner_id,c.seeker_id,c.conversation_id FROM rent_offers o JOIN conversations c ON c.conversation_id=o.conversation_id WHERE o.status='PENDING' AND o.valid_until<=CURRENT_TIMESTAMP(6) AND o.expires_at>CURRENT_TIMESTAMP(6) LIMIT 1000",Map.of());
  for(var row:expired)comm.expireOffer(CommunicationService.number(row,"offer_id"),CommunicationService.number(row,"conversation_id"));
 }
}
