package com.roomkhojo.feedback.repository;

import java.util.Map;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.stereotype.Repository;

@Repository
public class FeedbackRepository {
    private final NamedParameterJdbcTemplate jdbc;

    public FeedbackRepository(NamedParameterJdbcTemplate jdbc) { this.jdbc = jdbc; }

    public void create(long userId, String message) {
        jdbc.update("INSERT INTO feedback(user_id, message) VALUES (:userId, :message)",
                Map.of("userId", userId, "message", message));
    }
}
