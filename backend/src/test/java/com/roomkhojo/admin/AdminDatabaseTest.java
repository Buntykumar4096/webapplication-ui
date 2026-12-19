package com.roomkhojo.admin;
import java.util.*;import org.junit.jupiter.api.Test;import org.junit.jupiter.api.condition.EnabledIfEnvironmentVariable;import org.springframework.beans.factory.annotation.Autowired;import org.springframework.boot.test.context.SpringBootTest;import org.springframework.transaction.annotation.Transactional;import org.springframework.security.crypto.password.PasswordEncoder;import static org.junit.jupiter.api.Assertions.*;import com.roomkhojo.admin.repository.AdminRepository;import com.roomkhojo.admin.service.*;import com.roomkhojo.auth.repository.AuthRepository;import com.roomkhojo.property.repository.PropertyRepository;import com.roomkhojo.property.dto.request.PropertyCreateRequest;import com.roomkhojo.feedback.service.FeedbackService;import com.roomkhojo.feedback.dto.request.FeedbackRequest;
@SpringBootTest(properties={"ADMIN_MFA_KEY=AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA=","debug=false"}) @Transactional @EnabledIfEnvironmentVariable(named="RUN_ADMIN_DB_TESTS",matches="true")
class AdminDatabaseTest {
 @Autowired AdminRepository repository;@Autowired AdminService service;@Autowired AdminAuthService auth;@Autowired AdminCrypto crypto;@Autowired AuthRepository users;@Autowired PasswordEncoder passwords;@Autowired PropertyRepository properties;@Autowired FeedbackService feedback;
 long account(String prefix,String role){String email=prefix+UUID.randomUUID()+"@example.com";users.createUser(prefix,email,passwords.encode("test-only-password-123"));long id=users.findByEmail(email).orElseThrow().id();users.addTenantRole(id);if(role!=null){repository.jdbc().update("INSERT INTO user_roles(user_id,role_id) SELECT :id,role_id FROM roles WHERE role_code=:role",Map.of("id",id,"role",role));repository.jdbc().update("INSERT INTO admin_security(user_id,permissions) VALUES (:id,'LISTINGS,REPORTS')",Map.of("id",id));}return id;}
 @Autowired com.roomkhojo.auth.service.SuspensionAppealService appeals;
 @Autowired com.roomkhojo.auth.service.AuthService publicAuth;
 @Test void suspendedUsersCanAppealWithoutReceivingLoginAccess(){
  long owner=account("appeal-owner",null),other=account("appeal-other",null),root=account("appeal-root","SUPER_ADMIN"),limited=account("appeal-limited","ADMIN");
  String email=users.findById(owner).orElseThrow().email();String password="test-only-password-123";
  long room=properties.create(owner,new PropertyCreateRequest("Appeal room","1 RK","Patna","Test area",300000L,"",null,null,null,false,"Street",null));
  service.block(root,owner,true,"Misleading listings");assertFalse(users.isActive(owner));assertTrue(properties.findPublished(room).isEmpty());
  assertThrows(RuntimeException.class,()->publicAuth.login(new com.roomkhojo.auth.dto.request.LoginRequest(email,password)));
  assertThrows(RuntimeException.class,()->appeals.access(email,"wrong-password",null));
  assertThrows(RuntimeException.class,()->appeals.access(email,password,"short"));
  var result=appeals.access(email,password,"Please review my account, I have corrected the information.");assertEquals("BLOCKED",result.get("accountStatus"));assertEquals("Misleading listings",result.get("suspensionReason"));
  long appeal=repository.jdbc().queryForObject("SELECT MAX(appeal_id) FROM suspension_appeals WHERE user_id=:id",Map.of("id",owner),Long.class);
  assertThrows(RuntimeException.class,()->appeals.access(email,password,"Do not allow a second pending review request."));
  assertThrows(RuntimeException.class,()->service.reviewAppeal(limited,owner,appeal,"ACCEPTED","Verified"));
  assertThrows(RuntimeException.class,()->service.reviewAppeal(root,other,appeal,"ACCEPTED","Wrong owner"));
  service.reviewAppeal(root,owner,appeal,"IN_REVIEW","Checking details");assertFalse(users.isActive(owner));
  service.reviewAppeal(root,owner,appeal,"REJECTED","Please provide further explanation");assertFalse(users.isActive(owner));
  assertThrows(RuntimeException.class,()->service.reviewAppeal(root,owner,appeal,"ACCEPTED","Stale decision"));
  appeals.access(email,password,"I have now provided the additional information requested.");long next=repository.jdbc().queryForObject("SELECT MAX(appeal_id) FROM suspension_appeals WHERE user_id=:id",Map.of("id",owner),Long.class);
  service.deleteListing(root,room,"Confirmed misleading room");assertTrue(properties.findPublished(room).isEmpty());
  service.reviewAppeal(root,owner,next,"ACCEPTED","Identity checked, account restored");assertTrue(users.isActive(owner));assertTrue(properties.findPublished(room).isEmpty());
  assertEquals("ACTIVE",appeals.access(email,password,null).get("accountStatus"));assertThrows(RuntimeException.class,()->appeals.access(email,password,"Active accounts must not submit suspension appeals."));
  assertThrows(RuntimeException.class,()->service.deleteListing(root,room,"Repeat delete"));
  long room2=properties.create(owner,new PropertyCreateRequest("Permission room","1 RK","Patna","Test area",300000L,"",null,null,null,false,"Street",null));
  repository.jdbc().update("UPDATE admin_security SET permissions='REPORTS' WHERE user_id=:id",Map.of("id",limited));
  assertThrows(RuntimeException.class,()->service.deleteListing(limited,room2,"Not permitted"));assertThrows(RuntimeException.class,()->service.deleteListing(root,room2," "));
  assertTrue(properties.findPublished(room2).isPresent());
 }
 @Test void administrationUsesRealMysqlAndPreservesPublicIsolation(){
  long owner=account("owner",null),root=account("root","SUPER_ADMIN"),admin=account("admin","ADMIN");
  var login=auth.login(users.findById(admin).orElseThrow().email(),"test-only-password-123","integration");String secret=(String)login.get("secret"),code=crypto.totp(secret,java.time.Instant.now().getEpochSecond()/30);String session=auth.complete((String)login.get("challenge"),code,"integration");assertEquals(admin,auth.sessionUser(session));assertThrows(RuntimeException.class,()->auth.complete((String)login.get("challenge"),code,"integration"));
  assertThrows(RuntimeException.class,()->service.block(admin,owner,true,"No permission"));assertThrows(RuntimeException.class,()->service.createAdmin(admin,"Denied","denied@example.com",Set.of("USERS")));
  long room=properties.create(owner,new PropertyCreateRequest("Integration room","1 RK","Patna","Rajendra Nagar",300000L,"Owner note",new java.math.BigDecimal("25.600000"),new java.math.BigDecimal("85.100000"),null,false,"Street",null,true));assertTrue(properties.findPublished(room).isPresent());repository.jdbc().update("UPDATE properties SET moderation_status='PENDING_REVIEW' WHERE property_id=:id",Map.of("id",room));assertThrows(RuntimeException.class,()->feedback.context(admin,room));
  service.moderate(root,room,"REJECTED","PENDING_REVIEW","Incorrect details");service.moderate(root,room,"PENDING_REVIEW","REJECTED","Owner corrected details");service.moderate(admin,room,"APPROVED","PENDING_REVIEW","");assertTrue(properties.findPublished(room).isPresent());assertEquals(25.6,properties.findPublished(room).orElseThrow().latitude());assertEquals(85.1,properties.findPublished(room).orElseThrow().longitude());assertThrows(RuntimeException.class,()->service.moderate(root,room,"REJECTED","PENDING_REVIEW","Stale page"));
  properties.updateOwned(owner,room,new PropertyCreateRequest("Integration room","1 RK","Patna","Rajendra Nagar",300000L,"Owner note",null,null,null,false,"Street",null));assertTrue(properties.findPublished(room).isPresent());assertNull(properties.findPublished(room).orElseThrow().latitude());assertNull(properties.findPublished(room).orElseThrow().longitude());
  service.block(root,owner,true,"Review needed");assertTrue(properties.findPublished(room).isEmpty());service.block(root,owner,false,"Verified");assertTrue(properties.findPublished(room).isPresent());service.moderate(root,room,"UNPUBLISHED","APPROVED","Unavailable");assertTrue(properties.findPublished(room).isEmpty());
  feedback.report(owner,new FeedbackRequest("Incorrect location information","INCORRECT_INFORMATION",room));long report=repository.jdbc().queryForObject("SELECT MAX(feedback_id) FROM feedback WHERE user_id=:id",Map.of("id",owner),Long.class);service.report(admin,report,"RESOLVED","Checked with owner","Address corrected");assertEquals("RESOLVED",repository.jdbc().queryForObject("SELECT status FROM feedback WHERE feedback_id=:id",Map.of("id",report),String.class));
  var mine=feedback.mine(owner,0,10);var entries=(java.util.List<?>)mine.get("items");assertEquals(1,entries.size());var entry=(com.roomkhojo.feedback.dto.response.FeedbackResponse)entries.get(0);assertEquals("RESOLVED",entry.status());assertEquals("Address corrected",entry.response());assertEquals(room,entry.propertyId());assertTrue(((java.util.List<?>)feedback.mine(admin,0,10).get("items")).isEmpty());
  assertThrows(RuntimeException.class,()->feedback.report(owner,new FeedbackRequest("A complaint without room","OWNER_COMPLAINT",null)));
  assertThrows(RuntimeException.class,()->feedback.mine(owner,-1,10));
  String temporary=service.createAdmin(root,"New admin","new-"+UUID.randomUUID()+"@example.com",Set.of("USERS"));assertFalse(temporary.isBlank());assertFalse(temporary.equals(repository.jdbc().queryForObject("SELECT password_hash FROM users WHERE display_name='New admin' ORDER BY user_id DESC LIMIT 1",Map.of(),String.class)));assertThrows(RuntimeException.class,()->service.updateAdmin(root,root,"BLOCKED",Set.of()));
  for(String module:List.of("users","listings","reports","admins","logs"))assertNotNull(service.list(root,module,"","",0,20,"","","").get("items"));assertNotNull(service.dashboard(root).get("counts"));assertNotNull(service.detail(root,"listings",room).get("history"));
 }
}
