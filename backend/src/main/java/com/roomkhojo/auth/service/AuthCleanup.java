package com.roomkhojo.auth.service;
import java.util.Map;import org.springframework.stereotype.Component;import org.springframework.scheduling.annotation.Scheduled;import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
@Component public class AuthCleanup {
 private final NamedParameterJdbcTemplate jdbc;public AuthCleanup(NamedParameterJdbcTemplate jdbc){this.jdbc=jdbc;}
 @Scheduled(fixedDelay=60000) public void clean(){for(String table:java.util.List.of("auth_otps","auth_reset_grants","auth_google_nonces"))jdbc.update("DELETE FROM "+table+" WHERE expires_at<=CURRENT_TIMESTAMP(6) LIMIT 1000",Map.of());jdbc.update("DELETE FROM auth_rate_limits WHERE window_start<DATE_SUB(CURRENT_TIMESTAMP(6),INTERVAL 2 DAY) LIMIT 1000",Map.of());}
}
