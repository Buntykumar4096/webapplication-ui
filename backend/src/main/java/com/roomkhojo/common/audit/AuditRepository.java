package com.roomkhojo.common.audit;

import java.util.Map;

import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.stereotype.Repository;

@Repository
public class AuditRepository {

    private final NamedParameterJdbcTemplate jdbc;

    public AuditRepository(NamedParameterJdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    public void record(long userId, String eventType, String entityTable, long entityId, String summary) {
        jdbc.update("""
                INSERT INTO audit_logs(user_id, event_type, entity_table, entity_id, change_summary,
                                       created_by_user_id, updated_by_user_id)
                VALUES (:userId, :eventType, :entityTable, :entityId, :summary, :userId, :userId)
                """, Map.of("userId", userId, "eventType", eventType, "entityTable", entityTable,
                        "entityId", entityId, "summary", summary));
    }
}
