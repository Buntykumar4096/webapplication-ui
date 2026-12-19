package com.roomkhojo.auth.repository;
import org.springframework.stereotype.Repository;import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;import java.util.Map;
@Repository public class IdentityRepository {
 private final NamedParameterJdbcTemplate jdbc;public IdentityRepository(NamedParameterJdbcTemplate jdbc){this.jdbc=jdbc;}public NamedParameterJdbcTemplate jdbc(){return jdbc;}
 public Map<String,Object> lock(long id){return jdbc.queryForMap("SELECT * FROM users WHERE user_id=:id FOR UPDATE",Map.of("id",id));}
}
