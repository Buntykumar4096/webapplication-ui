package com.roomkhojo.property;

import java.math.BigDecimal;
import java.util.*;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIfEnvironmentVariable;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import com.roomkhojo.auth.repository.AuthRepository;
import com.roomkhojo.property.repository.PropertyRepository;
import com.roomkhojo.property.dto.request.*;
import com.roomkhojo.property.dto.response.PropertyResponse;
import static org.junit.jupiter.api.Assertions.*;

@SpringBootTest(properties={"ADMIN_MFA_KEY=AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA=","debug=false"})
@Transactional
@EnabledIfEnvironmentVariable(named="RUN_ADMIN_DB_TESTS",matches="true")
class PropertySearchDatabaseTest {
    @Autowired PropertyRepository properties;
    @Autowired AuthRepository users;
    @Autowired NamedParameterJdbcTemplate jdbc;
    long room(long owner,String city,String locality,String address,String lat,String lon,String status) {
        long id=properties.create(owner,new PropertyCreateRequest("Search fixture","1 RK",city,locality,300000L,"",lat==null?null:new BigDecimal(lat),lon==null?null:new BigDecimal(lon),null,false,address,null,lat!=null));
        jdbc.update("UPDATE properties SET moderation_status=:status WHERE property_id=:id",Map.of("id",id,"status",status));return id;
    }
    List<PropertyResponse> search(String query,Double lat,Double lon,double radius,int page,int size) {
        return properties.search(new PropertySearchRequest(query,null,null,lat,lon,radius,page,size));
    }
    @Test void fuzzyRankingOptionalRadiusAndPaginationUseRealMysql() {
        String email="search-"+UUID.randomUUID()+"@example.invalid";
        users.createUser("Search fixture",email,"not-a-login-hash");long owner=users.findByEmail(email).orElseThrow().id();users.addTenantRole(owner);
        long near=room(owner,"Patna","Rajendra Nagar","Gandhi Maidan, Bihar","25.6000","85.1000","APPROVED");
        long far=room(owner,"Patna","Kankarbagh","Bihar","25.9000","85.1000","APPROVED");
        long noPin=room(owner,"Patna","Rajendra Nagar","Bihar",null,null,"APPROVED");
        long pending=room(owner,"Patna","Rajendra Nagar","Bihar",null,null,"PENDING_REVIEW");
        for(String query:List.of("Pat","Patan","Ptna","Rajndra","Gandi Maidan","Bihra")) assertTrue(search(query,null,null,0,0,100).stream().anyMatch(r->r.id()==near),query);
        var unrestricted=search("Patna",25.6,85.1,0,0,100);
        assertTrue(unrestricted.stream().anyMatch(r->r.id()==far));assertTrue(unrestricted.stream().anyMatch(r->r.id()==noPin));assertTrue(unrestricted.stream().noneMatch(r->r.id()==pending));
        assertTrue(unrestricted.stream().filter(r->r.id()==far).findFirst().orElseThrow().distanceKm()>20);
        var limited=search("Patna",25.6,85.1,5,0,100);assertTrue(limited.stream().anyMatch(r->r.id()==near));assertTrue(limited.stream().noneMatch(r->r.id()==far||r.id()==noPin));
        assertTrue(search("",25.6,85.1,0,0,100).isEmpty());assertTrue(search("",25.6,85.1,5,0,100).stream().anyMatch(r->r.id()==near));
        var ranked=search("Patna Rajendra Nagar",null,null,0,0,100);int n=-1,f=-1;for(int i=0;i<ranked.size();i++){if(ranked.get(i).id()==near)n=i;if(ranked.get(i).id()==far)f=i;}assertTrue(n>=0&&f>n);
        var first=search("Patna",null,null,0,0,1);var second=search("Patna",null,null,0,1,1);assertEquals(unrestricted.get(0).id(),search("Patna",25.6,85.1,0,0,1).get(0).id());assertNotEquals(first.get(0).id(),second.get(0).id());
        jdbc.update("UPDATE users SET is_active=FALSE WHERE user_id=:id",Map.of("id",owner));assertTrue(search("Patna",null,null,0,0,100).stream().noneMatch(r->r.id()==near||r.id()==far||r.id()==noPin));
    }

    @Test void bestMatchAfterFirstBatchIsNotLost() {
        String email="batch-search-"+UUID.randomUUID()+"@example.invalid";
        users.createUser("Batch fixture",email,"not-a-login-hash");long owner=users.findByEmail(email).orElseThrow().id();
        var values=new org.springframework.jdbc.core.namedparam.MapSqlParameterSource[501];
        for(int i=0;i<values.length;i++) values[i]=new org.springframework.jdbc.core.namedparam.MapSqlParameterSource("owner",owner);
        jdbc.batchUpdate("INSERT INTO properties(owner_user_id,title,category,city,locality,monthly_rent_paise,moderation_status,created_by_user_id,updated_by_user_id) VALUES (:owner,'Batch fixture','1 RK','Batchville','Test Area',300000,'APPROVED',:owner,:owner)",values);
        long exact=room(owner,"Batchville","Exact Landmark","Exact Landmark",null,null,"APPROVED");
        var first=search("Batchvile Exact Landmark",null,null,0,0,1);
        assertEquals(exact,first.get(0).id());
        assertNotEquals(exact,search("Batchvile Exact Landmark",null,null,0,1,1).get(0).id());
    }
}
