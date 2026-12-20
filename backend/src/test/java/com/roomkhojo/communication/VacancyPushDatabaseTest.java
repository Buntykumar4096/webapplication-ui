package com.roomkhojo.communication;
import java.util.*;import static org.junit.jupiter.api.Assertions.*;
import org.junit.jupiter.api.Test;import org.junit.jupiter.api.condition.EnabledIfEnvironmentVariable;import org.springframework.beans.factory.annotation.Autowired;import org.springframework.boot.test.context.SpringBootTest;import org.springframework.transaction.annotation.Transactional;
import com.roomkhojo.communication.service.*;import com.roomkhojo.auth.repository.AuthRepository;import com.roomkhojo.auth.service.TokenService;import com.roomkhojo.property.repository.PropertyRepository;import com.roomkhojo.property.service.AvailabilityService;import com.roomkhojo.property.dto.request.*;import com.roomkhojo.property.dto.response.AvailabilityResponse;
@SpringBootTest(properties={"ADMIN_MFA_KEY=AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA=","debug=false"}) @Transactional @EnabledIfEnvironmentVariable(named="RUN_ADMIN_DB_TESTS",matches="true")
class VacancyPushDatabaseTest {
 @Autowired CommunicationService comm;@Autowired AuthRepository users;@Autowired TokenService tokens;@Autowired CommunicationPresence presence;@Autowired PropertyRepository rooms;@Autowired AvailabilityService vacancies;
 long user(){String email="vacancy-push-"+UUID.randomUUID()+"@example.invalid";users.createUser("Push fixture",email,"not-a-login-hash");return users.findByEmail(email).orElseThrow().id();}
 @Test void vacancyPushUsesExistingSenderWithoutNeedingAConversation()throws Exception{
  long owner=user(),seeker=user();long id=rooms.create(owner,new PropertyCreateRequest("Vacancy push","1 RK","Testcity","Area",300000L,"",null,null,null,false,null,null,false));
  String[] vapid=new WebPushCryptoTest().pair(),browser=new WebPushCryptoTest().pair();var push=new WebPushService(comm,tokens,presence,new com.fasterxml.jackson.databind.ObjectMapper(),vapid[0],vapid[1],"mailto:fixture@example.invalid");byte[] auth=new byte[16];new java.security.SecureRandom().nextBytes(auth);
  push.subscribe(seeker,"https://fcm.googleapis.com/fcm/send/"+UUID.randomUUID(),browser[0],Base64.getUrlEncoder().withoutPadding().encodeToString(auth));comm.preferences(seeker,true,true,true,false);
  vacancies.update(owner,id,new AvailabilityRequest("UPCOMING_VACANCY",AvailabilityResponse.today().plusDays(5),true,false,false,""));vacancies.subscribe(seeker,id,true);vacancies.update(owner,id,AvailabilityRequest.now());
  assertEquals(1,comm.jdbc().queryForObject("SELECT COUNT(*) FROM communication_push_queue WHERE property_id=:id AND kind='VACANCY' AND conversation_id IS NULL",Map.of("id",id),Integer.class));
  var http=org.mockito.Mockito.mock(java.net.http.HttpClient.class);var field=WebPushService.class.getDeclaredField("http");field.setAccessible(true);field.set(push,http);var response=org.mockito.Mockito.mock(java.net.http.HttpResponse.class);org.mockito.Mockito.when(response.statusCode()).thenReturn(201);org.mockito.Mockito.doReturn(response).when(http).send(org.mockito.ArgumentMatchers.any(java.net.http.HttpRequest.class),org.mockito.ArgumentMatchers.any());push.deliver();
  org.mockito.Mockito.verify(http,org.mockito.Mockito.times(1)).send(org.mockito.ArgumentMatchers.any(java.net.http.HttpRequest.class),org.mockito.ArgumentMatchers.any());assertEquals(0,comm.jdbc().queryForObject("SELECT COUNT(*) FROM communication_push_queue WHERE property_id=:id",Map.of("id",id),Integer.class));
 }
}
