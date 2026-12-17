package com.roomkhojo.feedback.repository;

import java.util.Map;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.stereotype.Repository;

@Repository
public class FeedbackRepository {
    private final NamedParameterJdbcTemplate jdbc;

    public FeedbackRepository(NamedParameterJdbcTemplate jdbc) { this.jdbc = jdbc; }

    public void create(long userId,String message,String category,Long propertyId) {
        var params=new org.springframework.jdbc.core.namedparam.MapSqlParameterSource().addValue("userId",userId).addValue("message",message).addValue("category",category).addValue("property",propertyId);
        if(propertyId!=null && jdbc.queryForObject("SELECT COUNT(*) FROM properties WHERE property_id=:property",params,Integer.class)==0)throw new org.springframework.web.server.ResponseStatusException(org.springframework.http.HttpStatus.BAD_REQUEST,"Room not found");
        jdbc.update("INSERT INTO feedback(user_id,message,category,property_id) VALUES (:userId,:message,:category,:property)",params);
    }
    public void create(long userId, String message) {
        jdbc.update("INSERT INTO feedback(user_id, message) VALUES (:userId, :message)",
                Map.of("userId", userId, "message", message));
    }
}
