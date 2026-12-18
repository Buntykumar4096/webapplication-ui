package com.roomkhojo.property.service;

import java.util.Map;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;
import com.roomkhojo.property.dto.response.PropertyResponse;
import com.roomkhojo.property.repository.PropertyRepository;

@Service
public class PropertyPosterService {
    private final PropertyRepository properties;
    private final NamedParameterJdbcTemplate jdbc;
    public PropertyPosterService(PropertyRepository properties,NamedParameterJdbcTemplate jdbc) {this.properties=properties;this.jdbc=jdbc;}

    @Transactional(readOnly=true)
    public PropertyResponse poster(long owner,long id) {
        return properties.findOwnedPoster(owner,id).orElseThrow(()->new ResponseStatusException(HttpStatus.NOT_FOUND));
    }

    @Transactional
    public void visit(long id) {
        // Aggregate counts only. No cookies, IPs, fingerprints or user identifiers are recorded.
        int updated=jdbc.update("""
                INSERT INTO property_qr_visits(property_id,visit_date,visit_count)
                SELECT p.property_id,UTC_DATE(),1 FROM properties p
                WHERE p.property_id=:id AND p.is_active=TRUE AND p.status IN ('PUBLISHED','BOOKED')
                  AND p.moderation_status='APPROVED' AND EXISTS
                  (SELECT 1 FROM users u WHERE u.user_id=p.owner_user_id AND u.status='ACTIVE' AND u.is_active=TRUE)
                ON DUPLICATE KEY UPDATE visit_count=LEAST(visit_count+1,2147483647)
                """,Map.of("id",id));
        if(updated==0)throw new ResponseStatusException(HttpStatus.NOT_FOUND);
    }

    @Transactional(readOnly=true)
    public Map<String,Long> stats(long owner,long id) {
        poster(owner,id);
        return jdbc.queryForObject("SELECT COALESCE(SUM(visit_count),0) total, COALESCE(SUM(CASE WHEN visit_date>=UTC_DATE()-INTERVAL 29 DAY THEN visit_count ELSE 0 END),0) recent FROM property_qr_visits WHERE property_id=:id",
                Map.of("id",id),(rs,row)->Map.of("totalVisits",rs.getLong("total"),"last30Days",rs.getLong("recent")));
    }
}
