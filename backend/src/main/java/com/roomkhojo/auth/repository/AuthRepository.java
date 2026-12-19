package com.roomkhojo.auth.repository;

import java.sql.Timestamp;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.Optional;

import org.springframework.jdbc.core.RowMapper;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.stereotype.Repository;

@Repository
public class AuthRepository {

    private static final RowMapper<UserRow> USER_MAPPER = (rs, rowNum) -> new UserRow(
            rs.getLong("user_id"), rs.getString("display_name"), rs.getString("email"),
            rs.getString("password_hash"), rs.getString("status"));

    private final NamedParameterJdbcTemplate jdbc;

    public AuthRepository(NamedParameterJdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    public void createUser(String name, String email, String passwordHash) {
        jdbc.update("""
                INSERT INTO users(display_name, email, password_hash)
                VALUES (:name, :email, :passwordHash)
                """, Map.of("name", name, "email", email, "passwordHash", passwordHash));
    }

    public Optional<UserRow> findByEmail(String email) {
        return jdbc.query("SELECT * FROM users WHERE email = :email AND is_active = TRUE", Map.of("email", email), USER_MAPPER)
                .stream().findFirst();
    }

    public Optional<UserRow> findById(long id) {
        return jdbc.query("SELECT * FROM users WHERE user_id = :id AND is_active = TRUE", Map.of("id", id), USER_MAPPER)
                .stream().findFirst();
    }

    public boolean isActive(long id) {
        return jdbc.queryForObject("SELECT COUNT(*) FROM users WHERE user_id = :id AND status = 'ACTIVE' AND is_active = TRUE AND registration_pending = FALSE",
                Map.of("id", id), Integer.class) == 1;
    }

    public void addTenantRole(long userId) {
        jdbc.update("""
                INSERT INTO user_roles(user_id, role_id, created_by_user_id, updated_by_user_id)
                SELECT :userId, role_id, :userId, :userId FROM roles WHERE role_code = 'TENANT' AND status = 'ACTIVE'
                """, Map.of("userId", userId));
    }

    public List<String> findRoles(long userId) {
        return jdbc.queryForList("""
                SELECT r.role_code FROM roles r JOIN user_roles ur ON ur.role_id = r.role_id
                WHERE ur.user_id = :userId AND ur.is_active = TRUE AND r.status = 'ACTIVE'
                """, Map.of("userId", userId), String.class);
    }

    public void createRefreshToken(long userId, String hash, Instant expiresAt) {
        jdbc.update("""
                INSERT INTO refresh_tokens(user_id, token_hash, expires_at, created_by_user_id, updated_by_user_id)
                VALUES (:userId, :hash, :expiresAt, :userId, :userId)
                """, Map.of("userId", userId, "hash", hash, "expiresAt", Timestamp.from(expiresAt)));
    }

    public Optional<Long> lockRefreshUser(String hash) {
        return jdbc.queryForList("""
                SELECT r.user_id FROM refresh_tokens r JOIN users u ON u.user_id = r.user_id
                WHERE r.token_hash = :hash AND r.expires_at > CURRENT_TIMESTAMP
                  AND u.status = 'ACTIVE' AND u.is_active = TRUE AND u.registration_pending = FALSE FOR UPDATE
                """, Map.of("hash", hash), Long.class).stream().findFirst();
    }

    public void deleteRefreshToken(String hash) {
        jdbc.update("DELETE FROM refresh_tokens WHERE token_hash = :hash", Map.of("hash", hash));
    }

    public void markSelfRegistered(long userId) {
        jdbc.update("""
                UPDATE users SET created_by_user_id = :id, updated_by_user_id = :id WHERE user_id = :id
                """, Map.of("id", userId));
    }

    public void markLogin(long userId) {
        jdbc.update("""
                UPDATE users SET last_login_at = CURRENT_TIMESTAMP(6), updated_by_user_id = :id
                WHERE user_id = :id
                """, Map.of("id", userId));
    }

    public long sessionVersion(long id){return jdbc.queryForObject("SELECT session_version FROM users WHERE user_id=:id",Map.of("id",id),Long.class);}
    public boolean pending(long id){return Boolean.TRUE.equals(jdbc.queryForObject("SELECT registration_pending FROM users WHERE user_id=:id",Map.of("id",id),Boolean.class));}
    public com.roomkhojo.auth.dto.response.AuthenticatedUserResponse profile(UserRow user){
      var row=jdbc.queryForMap("SELECT email_verified_at,mobile_no,mobile_verified_at,password_login,google_subject FROM users WHERE user_id=:id",Map.of("id",user.id()));
      String mobile=(String)row.get("mobile_no");boolean passwordLogin=Boolean.TRUE.equals(row.get("password_login"));
      return new com.roomkhojo.auth.dto.response.AuthenticatedUserResponse(user.id(),user.name(),user.email(),findRoles(user.id()),row.get("email_verified_at")!=null,mobile,row.get("mobile_verified_at")!=null,passwordLogin,row.get("google_subject")!=null,passwordLogin||(mobile!=null&&!mobile.isBlank()));
    }
    public record UserRow(long id, String name, String email, String passwordHash, String status) {
    }
}
