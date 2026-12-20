package com.roomkhojo.property.mapper;

import java.sql.ResultSet;
import java.sql.SQLException;

import org.springframework.jdbc.core.RowMapper;
import org.springframework.stereotype.Component;

import com.roomkhojo.property.dto.response.PropertyResponse;

@Component
public class PropertyRowMapper implements RowMapper<PropertyResponse> {

    @Override
    public PropertyResponse mapRow(ResultSet rs, int rowNum) throws SQLException {
        boolean shared = rs.getBoolean("location_shared");
        long imageId = rs.getLong("image_id");
        double distance = rs.getDouble("distance_km");
        Double distanceKm = rs.wasNull() || !shared ? null : distance;
        return new PropertyResponse(rs.getLong("property_id"), rs.getString("title"), rs.getString("category"),
                rs.getString("city"), rs.getString("locality"), rs.getLong("monthly_rent_paise"),
                rs.getString("description"), imageId == 0 ? null : "/api/v1/properties/images/" + imageId,
                distanceKm, rs.getTimestamp("created_at").toInstant(), rs.getString("address"), rs.getString("pin_code"), rs.getString("status"),rs.getString("moderation_status"),rs.getString("moderation_reason"),shared ? rs.getObject("latitude",Double.class) : null,shared ? rs.getObject("longitude",Double.class) : null,shared,rs.getBoolean("negotiable"),com.roomkhojo.property.dto.PropertyBadges.decode(rs.getString("badges")),com.roomkhojo.property.dto.response.AvailabilityResponse.of("BOOKED".equals(rs.getString("status"))?"OCCUPIED":rs.getString("availability_status"),rs.getObject("expected_availability_date",java.time.LocalDate.class),rs.getBoolean("advance_enquiries"),rs.getBoolean("advance_visits"),rs.getBoolean("occupant_visit_consent"),rs.getString("availability_remarks"),rs.getLong("availability_version")));
    }
}
