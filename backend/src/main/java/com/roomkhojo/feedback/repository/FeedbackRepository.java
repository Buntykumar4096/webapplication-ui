package com.roomkhojo.feedback.repository;

import java.util.Map;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.stereotype.Repository;

@Repository
public class FeedbackRepository {
    private final NamedParameterJdbcTemplate jdbc;

    public FeedbackRepository(NamedParameterJdbcTemplate jdbc) { this.jdbc = jdbc; }

    public java.util.Map<String,Object> mine(long userId,int page,int size) {
        var params=new org.springframework.jdbc.core.namedparam.MapSqlParameterSource().addValue("user",userId).addValue("size",size).addValue("offset",page*size);
        var items=jdbc.query("""
            SELECT f.feedback_id,f.message,f.category,f.property_id,p.title,u.display_name,f.status,
                   CASE WHEN f.status IN ('RESOLVED','DISMISSED') THEN f.resolution_reason ELSE NULL END public_response,
                   f.created_at,f.updated_at
            FROM feedback f LEFT JOIN properties p ON p.property_id=f.property_id
            LEFT JOIN users u ON u.user_id=p.owner_user_id
            WHERE f.user_id=:user ORDER BY f.feedback_id DESC LIMIT :size OFFSET :offset
            """,params,(rs,row)->new com.roomkhojo.feedback.dto.response.FeedbackResponse(rs.getLong("feedback_id"),rs.getString("message"),rs.getString("category"),rs.getObject("property_id",Long.class),rs.getString("title"),rs.getString("display_name"),rs.getString("status"),rs.getString("public_response"),rs.getTimestamp("created_at").toInstant(),rs.getTimestamp("updated_at").toInstant()));
        long total=jdbc.queryForObject("SELECT COUNT(*) FROM feedback WHERE user_id=:user",params,Long.class);
        return Map.of("items",items,"total",total,"page",page,"size",size);
    }
    public java.util.Optional<com.roomkhojo.feedback.dto.response.FeedbackRoomResponse> context(long userId,long propertyId) {
        return jdbc.query("""
            SELECT p.property_id,p.title,p.city,p.locality,u.display_name FROM properties p JOIN users u ON u.user_id=p.owner_user_id
            WHERE p.property_id=:property AND (
              (p.is_active=TRUE AND p.status IN ('PUBLISHED','BOOKED') AND p.moderation_status='APPROVED' AND u.is_active=TRUE AND u.status='ACTIVE')
              OR p.owner_user_id=:user OR EXISTS(SELECT 1 FROM saved_properties s WHERE s.user_id=:user AND s.property_id=p.property_id)
              OR EXISTS(SELECT 1 FROM feedback f WHERE f.user_id=:user AND f.property_id=p.property_id))
            """,Map.of("user",userId,"property",propertyId),(rs,row)->new com.roomkhojo.feedback.dto.response.FeedbackRoomResponse(rs.getLong("property_id"),rs.getString("title"),rs.getString("city"),rs.getString("locality"),rs.getString("display_name"))).stream().findFirst();
    }
    public void create(long userId,String message,String category,Long propertyId) {
        var params=new org.springframework.jdbc.core.namedparam.MapSqlParameterSource().addValue("userId",userId).addValue("message",message).addValue("category",category).addValue("property",propertyId);
        if(propertyId!=null && context(userId,propertyId).isEmpty())throw new org.springframework.web.server.ResponseStatusException(org.springframework.http.HttpStatus.BAD_REQUEST,"Room not found");
        jdbc.update("INSERT INTO feedback(user_id,message,category,property_id) VALUES (:userId,:message,:category,:property)",params);
    }
    public void create(long userId, String message) {
        jdbc.update("INSERT INTO feedback(user_id, message) VALUES (:userId, :message)",
                Map.of("userId", userId, "message", message));
    }
}
