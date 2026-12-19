package com.roomkhojo.communication.repository;
import org.springframework.stereotype.Repository;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
@Repository public class CommunicationRepository {
 private final NamedParameterJdbcTemplate jdbc;
 public NamedParameterJdbcTemplate jdbc(){return jdbc;}
 public CommunicationRepository(NamedParameterJdbcTemplate jdbc){this.jdbc=jdbc;}
}
