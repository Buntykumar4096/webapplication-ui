package com.roomkhojo.property;

import java.math.BigDecimal;
import java.util.*;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIfEnvironmentVariable;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.transaction.annotation.Transactional;
import com.roomkhojo.auth.repository.AuthRepository;
import com.roomkhojo.property.repository.PropertyRepository;
import com.roomkhojo.property.service.PropertyPosterService;
import com.roomkhojo.property.dto.request.*;
import static org.junit.jupiter.api.Assertions.*;

@SpringBootTest(properties={"ADMIN_MFA_KEY=AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA=","debug=false"})
@Transactional
@EnabledIfEnvironmentVariable(named="RUN_ADMIN_DB_TESTS",matches="true")
class MapConsentDatabaseTest {
 @Autowired PropertyRepository properties;
 @Autowired AuthRepository users;
 @Autowired PropertyPosterService posters;
 PropertyCreateRequest fields(boolean shared){return new PropertyCreateRequest("Private map fixture","1 RK","Patna","Rajendra Nagar",300000L,"",new BigDecimal("25.610001"),new BigDecimal("85.110001"),null,false,"Street",null,shared);}
 @Test void coordinatesArePrivateUntilExplicitlySharedAndRevocationRemovesAllPublicDistanceSignals() throws Exception {
  String email="pin-consent-"+UUID.randomUUID()+"@example.invalid";users.createUser("Map privacy fixture",email,"not-a-login-hash");long owner=users.findByEmail(email).orElseThrow().id();users.addTenantRole(owner);
  var f=fields(false);long id=properties.create(owner,f);
  var raw=properties.findOwnedFields(owner,id).orElseThrow();assertFalse(raw.locationShared());assertEquals(f.latitude(),raw.latitude());
  assertNull(properties.findPublished(id).orElseThrow().latitude());assertNull(properties.findPublished(id).orElseThrow().longitude());assertFalse(properties.findPublished(id).orElseThrow().locationShared());
  assertNull(posters.poster(owner,id).latitude());assertNull(properties.findByOwner(owner).get(0).longitude());
  properties.save(owner,id);assertNull(properties.findSavedDetails(owner).get(0).latitude());
  var all=properties.search(new PropertySearchRequest("Patna",null,null,25.610001,85.110001,0,0,100));var privateRoom=all.stream().filter(r->r.id()==id).findFirst().orElseThrow();assertNull(privateRoom.latitude());assertNull(privateRoom.distanceKm());
  var nearby=new PropertySearchRequest("Patna",null,null,25.610001,85.110001,5,0,100);assertTrue(properties.search(nearby).stream().noneMatch(r->r.id()==id));
  properties.updateOwned(owner,id,fields(true));assertTrue(properties.findPublished(id).orElseThrow().locationShared());assertEquals(25.610001,properties.findPublished(id).orElseThrow().latitude());assertTrue(properties.findOwnedFields(owner,id).orElseThrow().locationShared());assertTrue(properties.search(nearby).stream().anyMatch(r->r.id()==id&&r.distanceKm()!=null));
  properties.updateOwned(owner,id,fields(false));assertNull(properties.findPublished(id).orElseThrow().latitude());assertTrue(properties.search(nearby).stream().noneMatch(r->r.id()==id));assertNull(properties.findSavedDetails(owner).get(0).longitude());assertFalse(properties.findOwnedFields(owner,id).orElseThrow().locationShared());assertNotNull(properties.findOwnedFields(owner,id).orElseThrow().latitude());
  String json=new com.fasterxml.jackson.databind.ObjectMapper().findAndRegisterModules().writeValueAsString(properties.findPublished(id).orElseThrow());assertFalse(json.contains("25.610001"));assertFalse(json.contains("85.110001"));
 }
 @Test void sharingRequiresACompletePinAndOldRequestsDefaultToPrivate(){
  var old=new PropertyCreateRequest("Room","1 RK","Patna","Area",300000L,"",BigDecimal.ONE,BigDecimal.ONE,null,false,null,null);assertFalse(old.locationShared());
  try(var factory=jakarta.validation.Validation.buildDefaultValidatorFactory()){
   assertFalse(factory.getValidator().validate(new PropertyCreateRequest("Room","1 RK","Patna","Area",300000L,"",null,null,null,false,null,null,true)).isEmpty());
   assertTrue(factory.getValidator().validate(fields(true)).isEmpty());assertTrue(factory.getValidator().validate(fields(false)).isEmpty());
  }
 }
}
