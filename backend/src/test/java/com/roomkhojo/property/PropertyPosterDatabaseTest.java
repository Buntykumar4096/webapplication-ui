package com.roomkhojo.property;

import java.util.Map;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIfEnvironmentVariable;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.web.server.ResponseStatusException;
import com.roomkhojo.auth.repository.AuthRepository;
import com.roomkhojo.property.repository.PropertyRepository;
import com.roomkhojo.property.service.PropertyPosterService;
import com.roomkhojo.property.dto.request.PropertyCreateRequest;
import static org.junit.jupiter.api.Assertions.*;

@SpringBootTest(properties={"ADMIN_MFA_KEY=AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA=","debug=false"})
@Transactional
@EnabledIfEnvironmentVariable(named="RUN_ADMIN_DB_TESTS",matches="true")
class PropertyPosterDatabaseTest {
    @Autowired PropertyPosterService posters;
    @Autowired PropertyRepository properties;
    @Autowired AuthRepository users;
    @Autowired NamedParameterJdbcTemplate jdbc;
    long owner(){String email="poster-"+UUID.randomUUID()+"@example.invalid";users.createUser("Poster fixture",email,"not-a-password-hash");long id=users.findByEmail(email).orElseThrow().id();users.addTenantRole(id);return id;}
    void moderation(long id,String status){jdbc.update("UPDATE properties SET moderation_status=:status WHERE property_id=:id",Map.of("id",id,"status",status));}
    @Test void permanentIdsCurrentDetailsVisibilityAndAggregateVisitsUseMysql() {
        long owner=owner(),other=owner();
        long id=properties.create(owner,new PropertyCreateRequest("Poster fixture","1 RK","Patna","Rajendra Nagar",500000L,"",null,null,null,false,"Street",null));
        assertTrue(properties.findPublished(id).isPresent());
        moderation(id,"PENDING_REVIEW");
        properties.addImage(id,"not-an-external-photo.jpg",0,owner,15000,"test-hash");
        long image=properties.activeImageIds(id).get(0);
        assertEquals(id,posters.poster(owner,id).id());
        assertThrows(ResponseStatusException.class,()->posters.poster(other,id));
        assertTrue(properties.findPublished(id).isEmpty());assertTrue(properties.findImageKey(image,null).isEmpty());assertTrue(properties.findImageKey(image,owner).isPresent());
        assertThrows(ResponseStatusException.class,()->posters.visit(id));assertEquals(0,posters.stats(owner,id).get("totalVisits"));
        moderation(id,"APPROVED");posters.visit(id);posters.visit(id);
        assertEquals(2,posters.stats(owner,id).get("totalVisits"));assertEquals(2,posters.stats(owner,id).get("last30Days"));
        assertEquals(1,jdbc.queryForObject("SELECT COUNT(*) FROM property_qr_visits WHERE property_id=:id",Map.of("id",id),Integer.class));
        assertTrue(properties.findImageKey(image,null).isPresent());
        properties.setAvailability(owner,id,false);
        assertEquals("BOOKED",properties.findPublished(id).orElseThrow().status());assertFalse(properties.findPhotoUrls(id,null).isEmpty());posters.visit(id);
        properties.updateOwned(owner,id,new PropertyCreateRequest("Updated poster fixture","1 RK","Patna","New locality",650000L,"",null,null,null,false,"New street",null));
        assertTrue(properties.findPublished(id).isPresent());assertTrue(properties.findImageKey(image,null).isPresent());
        moderation(id,"APPROVED");assertEquals(id,properties.findPublished(id).orElseThrow().id());assertEquals(650000L,properties.findPublished(id).orElseThrow().monthlyRentPaise());
        for(String status:new String[]{"REJECTED","UNPUBLISHED"}){moderation(id,status);assertTrue(properties.findPublished(id).isEmpty());assertTrue(properties.findPhotoUrls(id,null).isEmpty());assertTrue(properties.findImageKey(image,null).isEmpty());assertThrows(ResponseStatusException.class,()->posters.visit(id));}
        moderation(id,"APPROVED");jdbc.update("UPDATE users SET is_active=FALSE WHERE user_id=:id",Map.of("id",owner));assertTrue(properties.findPublished(id).isEmpty());assertThrows(ResponseStatusException.class,()->posters.visit(id));jdbc.update("UPDATE users SET is_active=TRUE WHERE user_id=:id",Map.of("id",owner));
        jdbc.update("INSERT INTO property_qr_visits(property_id,visit_date,visit_count) VALUES (:id,UTC_DATE()-INTERVAL 40 DAY,7)",Map.of("id",id));assertEquals(10,posters.stats(owner,id).get("totalVisits"));assertEquals(3,posters.stats(owner,id).get("last30Days"));
        properties.removeOwned(owner,id);assertTrue(properties.findPublished(id).isEmpty());assertThrows(ResponseStatusException.class,()->posters.poster(owner,id));assertThrows(ResponseStatusException.class,()->posters.visit(id));
    }
}
