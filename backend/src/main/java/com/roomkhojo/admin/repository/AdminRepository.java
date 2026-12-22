package com.roomkhojo.admin.repository;

import java.util.*;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.stereotype.Repository;

@Repository
public class AdminRepository {
    private final NamedParameterJdbcTemplate jdbc;
    public NamedParameterJdbcTemplate jdbc(){return jdbc;}
    public AdminRepository(NamedParameterJdbcTemplate jdbc) { this.jdbc=jdbc; }
    public boolean administrative(long id) {
        return jdbc.queryForObject("SELECT COUNT(*) FROM user_roles ur JOIN roles r ON r.role_id=ur.role_id JOIN users u ON u.user_id=ur.user_id WHERE ur.user_id=:id AND ur.is_active=TRUE AND r.role_code IN ('ADMIN','SUPER_ADMIN') AND r.status='ACTIVE' AND u.status='ACTIVE' AND u.is_active=TRUE",Map.of("id",id),Integer.class)>0;
    }
    public boolean superAdmin(long id) {
        return jdbc.queryForObject("SELECT COUNT(*) FROM user_roles ur JOIN roles r ON r.role_id=ur.role_id WHERE ur.user_id=:id AND ur.is_active=TRUE AND r.role_code='SUPER_ADMIN' AND r.status='ACTIVE'",Map.of("id",id),Integer.class)>0;
    }
    public void lockAdministration() { jdbc.queryForList("SELECT id FROM admin_bootstrap_lock WHERE id=1 FOR UPDATE",Map.of()); }
    public List<String> permissions(long id) {
        if(superAdmin(id))return List.of("USERS","LISTINGS","REPORTS","LOGS","SERVICES","LOCATIONS","PRICING","PACKAGES","PUBLISH_CONFIG","AUDIT");
        String values=jdbc.queryForObject("SELECT permissions FROM admin_security WHERE user_id=:id",Map.of("id",id),String.class);
        return values==null||values.isBlank()?List.of():Arrays.asList(values.split(","));
    }
    public void revoke(long id) {
        jdbc.update("DELETE FROM admin_sessions WHERE user_id=:id",Map.of("id",id));
        jdbc.update("DELETE FROM refresh_tokens WHERE user_id=:id",Map.of("id",id));
        jdbc.update("UPDATE admin_security SET auth_version=auth_version+1 WHERE user_id=:id",Map.of("id",id));
    }
    public void audit(long actor,String action,String table,long id,String previous,String next,String reason) {
        var p=new org.springframework.jdbc.core.namedparam.MapSqlParameterSource().addValue("actor",actor).addValue("action",action).addValue("table",table).addValue("id",id).addValue("previous",previous).addValue("next",next).addValue("reason",reason==null?"":reason);
        jdbc.update("INSERT INTO audit_logs(user_id,event_type,entity_table,entity_id,change_summary,created_by_user_id,updated_by_user_id,previous_status,new_status,reason) VALUES (:actor,:action,:table,:id,:action,:actor,:actor,:previous,:next,:reason)",p);
    }
}
