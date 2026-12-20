package com.roomkhojo.property;

import java.util.*;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIfEnvironmentVariable;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.transaction.annotation.Transactional;
import com.roomkhojo.auth.repository.AuthRepository;
import com.roomkhojo.property.repository.PropertyRepository;
import com.roomkhojo.property.dto.PropertyBadges;
import com.roomkhojo.property.dto.request.*;
import static org.junit.jupiter.api.Assertions.*;

@SpringBootTest(properties={"ADMIN_MFA_KEY=AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA=","debug=false"})
@Transactional
@EnabledIfEnvironmentVariable(named="RUN_ADMIN_DB_TESTS",matches="true")
class PropertyBadgesDatabaseTest {
 @Autowired org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate jdbc;
 @Autowired PropertyRepository properties;
 @Autowired AuthRepository users;
 PropertyCreateRequest fields(List<String> badges) { return new PropertyCreateRequest("Badge fixture","1 RK","Patna","Test locality",300000L,"",null,null,null,false,null,null,false,false,badges); }
 @Test void optionalBadgesSurviveCreateSearchPreviewEditAndClear() {
   String email="badges-test-"+UUID.randomUUID()+"@example.invalid";
   users.createUser("Badge fixture",email,"not-a-login-hash");long owner=users.findByEmail(email).orElseThrow().id();users.addTenantRole(owner);
   long id=properties.create(owner,fields(PropertyBadges.OPTIONS));
   assertEquals(PropertyBadges.OPTIONS,properties.findOwnedFields(owner,id).orElseThrow().badges());
   assertEquals(PropertyBadges.OPTIONS,properties.findPublished(id).orElseThrow().preview().badges());
   assertEquals(PropertyBadges.OPTIONS,properties.search(new PropertySearchRequest("Patna",null,null,null,null,0,0,100)).stream().filter(r->r.id()==id).findFirst().orElseThrow().badges());
   properties.updateOwned(owner,id,fields(List.of("Other: Near college")));
   assertEquals(List.of("Other: Near college"),properties.findByOwner(owner).stream().filter(r->r.id()==id).findFirst().orElseThrow().badges());
   properties.updateOwned(owner,id,fields(List.of()));assertTrue(properties.findPublished(id).orElseThrow().badges().isEmpty());
   long empty=properties.create(owner,fields(null));assertTrue(properties.findOwnedFields(owner,empty).orElseThrow().badges().isEmpty());
 }
 @Test void unknownDuplicateAndNullBadgesAreRejectedAndLegacyRequestsRemainValid() {
   try(var factory=jakarta.validation.Validation.buildDefaultValidatorFactory()) {
     var validator=factory.getValidator();
     assertTrue(validator.validate(fields(null)).isEmpty());
     assertTrue(validator.validate(fields(PropertyBadges.OPTIONS)).isEmpty());
     assertFalse(validator.validate(fields(List.of("Unapproved label"))).isEmpty());
     assertFalse(validator.validate(fields(List.of("Other: Near college","Other: Near college"))).isEmpty());
     assertFalse(validator.validate(fields(Arrays.asList((String)null))).isEmpty());
   }
 }

 @Test void customRoomTypeAndHighlightPersistButPhoneConsentCannotBeEnabled(){String email="badges-test-"+UUID.randomUUID()+"@example.invalid";users.createUser("Owner",email,"not-a-login-hash");long owner=users.findByEmail(email).orElseThrow().id();users.addTenantRole(owner);var request=new PropertyCreateRequest("Custom type","Studio with kitchen","Patna","Near college",300000L,"",null,null,"9876543210",true,null,null,false,false,List.of("Girls Only","Other: Near college"));long id=properties.create(owner,request);assertEquals("Studio with kitchen",properties.findOwnedFields(owner,id).orElseThrow().type());assertEquals(List.of("Girls Only","Other: Near college"),properties.findByOwner(owner).stream().filter(r->r.id()==id).findFirst().orElseThrow().badges());assertEquals(Boolean.FALSE,jdbc.queryForObject("SELECT contact_consent FROM properties WHERE property_id=:id",Map.of("id",id),Boolean.class));}
}
