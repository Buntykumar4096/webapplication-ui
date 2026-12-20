package com.roomkhojo.property.service;
import java.time.*;
import java.util.*;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.jdbc.core.namedparam.*;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;
import com.roomkhojo.property.dto.request.AvailabilityRequest;
import com.roomkhojo.property.dto.response.AvailabilityResponse;
import com.roomkhojo.communication.service.CommunicationService;
import com.roomkhojo.common.audit.AuditRepository;
@Service
public class AvailabilityService {
 private final NamedParameterJdbcTemplate jdbc;private final CommunicationService comm;private final AuditRepository audit;
 public AvailabilityService(NamedParameterJdbcTemplate jdbc,CommunicationService comm,AuditRepository audit){this.jdbc=jdbc;this.comm=comm;this.audit=audit;}
 private ResponseStatusException bad(String text){return new ResponseStatusException(HttpStatus.BAD_REQUEST,text);}
 private long n(Map<String,Object> r,String k){return ((Number)r.get(k)).longValue();}
 private LocalDate date(Object value){return value==null?null:value instanceof java.sql.Date d?d.toLocalDate():(LocalDate)value;}
 private Map<String,Object> owned(long owner,long id){comm.active(owner);var rows=jdbc.queryForList("SELECT * FROM properties WHERE property_id=:id AND owner_user_id=:owner AND is_active=TRUE AND status IN ('PUBLISHED','BOOKED') FOR UPDATE",Map.of("id",id,"owner",owner));if(rows.isEmpty())throw new ResponseStatusException(HttpStatus.NOT_FOUND,"Room not found in your listings");return rows.get(0);}
 private Map<String,Object> visible(long id,boolean lock){var rows=jdbc.queryForList("SELECT p.* FROM properties p JOIN users u ON u.user_id=p.owner_user_id WHERE p.property_id=:id AND p.is_active=TRUE AND p.status IN ('PUBLISHED','BOOKED') AND p.moderation_status='APPROVED' AND u.is_active=TRUE AND u.status='ACTIVE'"+(lock?" FOR UPDATE":""),Map.of("id",id));if(rows.isEmpty())throw new ResponseStatusException(HttpStatus.NOT_FOUND,"Room unavailable");return rows.get(0);}
 public void validate(AvailabilityRequest r,Map<String,Object> old){
  if(r==null||r.status()==null||!Set.of("AVAILABLE_NOW","UPCOMING_VACANCY","OCCUPIED").contains(r.status()))throw bad("Choose a valid availability status");
  if(r.remarks()!=null&&r.remarks().length()>500)throw bad("Availability remarks must be at most 500 characters");
  if("UPCOMING_VACANCY".equals(r.status())){
   if(r.expectedDate()==null)throw bad("Expected availability date is required");
   boolean same=old!=null&&"UPCOMING_VACANCY".equals(old.get("availability_status"))&&Objects.equals(r.expectedDate(),date(old.get("expected_availability_date")));
   if(!same&&!r.expectedDate().isAfter(AvailabilityResponse.today()))throw bad("Choose a future expected availability date");
   if(r.expectedDate().isAfter(AvailabilityResponse.today().plusYears(2)))throw bad("Choose an expected date within two years");
   if(r.visits()&&!r.consent())throw bad("Confirm the current occupant consents before allowing advance visits");
  }
 }
 @Transactional public void update(long owner,long id,AvailabilityRequest r){
  var old=owned(owner,id);validate(r,old);boolean upcoming="UPCOMING_VACANCY".equals(r.status());LocalDate expected=upcoming?r.expectedDate():null;String remarks=r.remarks()==null?"":r.remarks().trim();
  boolean wasUpcoming="UPCOMING_VACANCY".equals(old.get("availability_status"));boolean lifecycle=!r.status().equals(old.get("availability_status"))||!Objects.equals(expected,date(old.get("expected_availability_date")));
  boolean enquiries=!upcoming||r.enquiries(),visits=upcoming&&r.visits(),consent=upcoming&&r.consent();
  if(!lifecycle&&enquiries==Boolean.TRUE.equals(old.get("advance_enquiries"))&&visits==Boolean.TRUE.equals(old.get("advance_visits"))&&consent==Boolean.TRUE.equals(old.get("occupant_visit_consent"))&&remarks.equals(old.get("availability_remarks")))return;
  long version=n(old,"availability_version")+(lifecycle?1:0);
  var p=new MapSqlParameterSource("id",id).addValue("owner",owner).addValue("status",r.status()).addValue("legacy","OCCUPIED".equals(r.status())?"BOOKED":"PUBLISHED").addValue("date",expected==null?null:java.sql.Date.valueOf(expected)).addValue("enquiries",enquiries).addValue("visits",visits).addValue("consent",consent).addValue("remarks",remarks).addValue("version",version);
  jdbc.update("UPDATE properties SET availability_status=:status,status=:legacy,expected_availability_date=:date,advance_enquiries=:enquiries,advance_visits=:visits,occupant_visit_consent=:consent,availability_remarks=:remarks,availability_version=:version,updated_by_user_id=:owner WHERE property_id=:id",p);
  if(lifecycle||!visits)cancelVisits(id,version,"Room availability or visit permissions changed");
  if(wasUpcoming&&lifecycle){String title="AVAILABLE_NOW".equals(r.status())?"Owner confirmed the room is available":"OCCUPIED".equals(r.status())?"Upcoming vacancy cancelled":"Expected availability changed to "+expected;
   for(long user:jdbc.queryForList("SELECT s.user_id FROM vacancy_subscriptions s JOIN users u ON u.user_id=s.user_id WHERE s.property_id=:id AND u.status='ACTIVE' AND u.is_active=TRUE",Map.of("id",id),Long.class))comm.notifyProperty(user,id,"vacancy:"+id+":"+version,title,false);
  }
  audit.record(owner,"PROPERTY_AVAILABILITY_CHANGED","properties",id,r.status()+ (expected==null?"":" expected "+expected));
 }
 @Transactional public void cancelForRemoval(long owner,long id){var old=owned(owner,id);if("UPCOMING_VACANCY".equals(old.get("availability_status")))update(owner,id,new AvailabilityRequest("OCCUPIED",null,true,false,false,""));}
 @Transactional public void subscribe(long user,long id,boolean enable){comm.limit(user);if(!enable){jdbc.update("DELETE FROM vacancy_subscriptions WHERE property_id=:id AND user_id=:user",Map.of("id",id,"user",user));return;}var room=visible(id,true);if(n(room,"owner_user_id")==user)throw bad("You cannot subscribe to your own room");if(!"UPCOMING_VACANCY".equals(room.get("availability_status")))throw bad("This room has no upcoming vacancy");jdbc.update("INSERT IGNORE INTO vacancy_subscriptions(property_id,user_id) VALUES (:id,:user)",Map.of("id",id,"user",user));}
 @Transactional(readOnly=true) public Map<String,Object> state(long user,long id){comm.active(user);var room=visible(id,false);return Map.of("subscribed",jdbc.queryForObject("SELECT COUNT(*) FROM vacancy_subscriptions WHERE property_id=:id AND user_id=:user",Map.of("id",id,"user",user),Integer.class)>0,"owner",n(room,"owner_user_id")==user,"visits",jdbc.queryForList("SELECT visit_id id,DATE_FORMAT(requested_for,'%Y-%m-%dT%H:%i:%s') requestedFor,status FROM property_visit_requests WHERE property_id=:id AND user_id=:user AND expires_at>CURRENT_TIMESTAMP(6) ORDER BY visit_id DESC LIMIT 10",Map.of("id",id,"user",user)));}
 @Transactional(readOnly=true) public Map<String,Object> interest(long owner,long id){
  comm.active(owner);if(jdbc.queryForObject("SELECT COUNT(*) FROM properties WHERE property_id=:id AND owner_user_id=:owner AND is_active=TRUE",Map.of("id",id,"owner",owner),Integer.class)==0)throw new ResponseStatusException(HttpStatus.NOT_FOUND);
  var p=Map.of("id",id);return Map.of("subscribers",jdbc.queryForList("SELECT u.display_name name FROM vacancy_subscriptions s JOIN users u ON u.user_id=s.user_id WHERE s.property_id=:id AND u.status='ACTIVE' AND u.is_active=TRUE ORDER BY s.created_at DESC LIMIT 100",p),"subscriberCount",jdbc.queryForObject("SELECT COUNT(*) FROM vacancy_subscriptions WHERE property_id=:id",p,Integer.class),"enquiryCount",jdbc.queryForObject("SELECT COUNT(*) FROM conversations WHERE property_id=:id",p,Integer.class),"visits",jdbc.queryForList("SELECT v.visit_id id,DATE_FORMAT(v.requested_for,'%Y-%m-%dT%H:%i:%s') requestedFor,v.status,u.display_name name FROM property_visit_requests v JOIN users u ON u.user_id=v.user_id WHERE v.property_id=:id AND v.expires_at>CURRENT_TIMESTAMP(6) ORDER BY v.visit_id DESC LIMIT 100",p));
 }
 @Transactional public long requestVisit(long user,long id,LocalDateTime when){
  comm.limit(user);var room=visible(id,true);if(n(room,"owner_user_id")==user)throw bad("You cannot request a visit to your own room");if(!"UPCOMING_VACANCY".equals(room.get("availability_status"))||!Boolean.TRUE.equals(room.get("advance_visits"))||!Boolean.TRUE.equals(room.get("occupant_visit_consent")))throw bad("Advance visits are not enabled");
  if(when==null||!when.isAfter(LocalDateTime.now(AvailabilityResponse.ZONE))||when.isAfter(LocalDateTime.now(AvailabilityResponse.ZONE).plusMonths(6)))throw bad("Choose a future visit time within six months (India time)");
  var p=new MapSqlParameterSource("id",id).addValue("user",user).addValue("when",when).addValue("version",n(room,"availability_version"));
  var existing=jdbc.queryForList("SELECT visit_id FROM property_visit_requests WHERE property_id=:id AND user_id=:user AND status IN ('PENDING','CONFIRMED') AND expires_at>CURRENT_TIMESTAMP(6) AND requested_for>:now",p.addValue("now",LocalDateTime.now(AvailabilityResponse.ZONE)),Long.class);if(!existing.isEmpty())return existing.get(0);
  var keys=new org.springframework.jdbc.support.GeneratedKeyHolder();jdbc.update("INSERT INTO property_visit_requests(property_id,user_id,requested_for,availability_version) VALUES (:id,:user,:when,:version)",p,keys,new String[]{"visit_id"});long visit=Objects.requireNonNull(keys.getKey()).longValue();
  comm.notifyProperty(n(room,"owner_user_id"),id,"visit:"+visit+":requested","Advance room visit requested for "+when.toString().replace('T',' ')+" IST",true);return visit;
 }
 @Transactional public void visitAction(long user,long id,long visit,String status){
  comm.limit(user);var room=visible(id,true);var rows=jdbc.queryForList("SELECT * FROM property_visit_requests WHERE visit_id=:visit AND property_id=:id AND expires_at>CURRENT_TIMESTAMP(6) FOR UPDATE",Map.of("visit",visit,"id",id));if(rows.isEmpty())throw new ResponseStatusException(HttpStatus.NOT_FOUND);var row=rows.get(0);boolean owner=n(room,"owner_user_id")==user,seeker=n(row,"user_id")==user;
  if((!owner&&!seeker)||(!owner&&!"CANCELLED".equals(status))||!Set.of("CONFIRMED","DECLINED","CANCELLED").contains(status))throw new ResponseStatusException(HttpStatus.FORBIDDEN);
  if(status.equals(row.get("status")))return;if(!Set.of("PENDING","CONFIRMED").contains(row.get("status")))throw bad("Visit request is already closed");
  if("CONFIRMED".equals(status)&&(!Boolean.TRUE.equals(room.get("advance_visits"))||!Boolean.TRUE.equals(room.get("occupant_visit_consent"))||!"UPCOMING_VACANCY".equals(room.get("availability_status"))||n(room,"availability_version")!=n(row,"availability_version")))throw bad("Reconfirm the occupant's consent and current vacancy before accepting visits");
  jdbc.update("UPDATE property_visit_requests SET status=:status WHERE visit_id=:visit",Map.of("status",status,"visit",visit));long recipient=owner?n(row,"user_id"):n(room,"owner_user_id");comm.notifyProperty(recipient,id,"visit:"+visit+":"+status,"Room visit "+status.toLowerCase(Locale.ROOT)+" (India time)",!owner);
 }
 private void cancelVisits(long id,long version,String reason){for(var row:jdbc.queryForList("SELECT visit_id,user_id FROM property_visit_requests WHERE property_id=:id AND status IN ('PENDING','CONFIRMED') AND expires_at>CURRENT_TIMESTAMP(6) FOR UPDATE",Map.of("id",id))){jdbc.update("UPDATE property_visit_requests SET status='CANCELLED' WHERE visit_id=:visit",Map.of("visit",n(row,"visit_id")));comm.notifyProperty(n(row,"user_id"),id,"visit:"+n(row,"visit_id")+":CANCELLED",reason+"; visit cancelled",false);}}
 @Transactional public void remind(long id){
  var rows=jdbc.queryForList("SELECT p.* FROM properties p JOIN users u ON u.user_id=p.owner_user_id WHERE p.property_id=:id AND p.status='PUBLISHED' AND p.is_active=TRUE AND p.moderation_status='APPROVED' AND p.availability_status='UPCOMING_VACANCY' AND u.status='ACTIVE' AND u.is_active=TRUE FOR UPDATE",Map.of("id",id));if(rows.isEmpty())return;var r=rows.get(0);LocalDate expected=date(r.get("expected_availability_date")),today=AvailabilityResponse.today();long version=n(r,"availability_version");
  String column=null,title=null,kind=null;if(!expected.isAfter(today)&&n(r,"vacancy_confirmation_version")!=version){column="vacancy_confirmation_version";title="Expected vacancy date reached. Confirm availability, reschedule or cancel.";kind="confirm";}
  else if(expected.isAfter(today)&&!expected.isAfter(today.plusDays(3))&&n(r,"vacancy_reminder_version")!=version){column="vacancy_reminder_version";title="Upcoming vacancy is expected on "+expected+". Please confirm when ready.";kind="reminder";}
  if(column!=null){jdbc.update("UPDATE properties SET "+column+"=:version WHERE property_id=:id",Map.of("version",version,"id",id));comm.notifyProperty(n(r,"owner_user_id"),id,"vacancy:"+id+":"+version+":"+kind,title,true);}
 }
}
