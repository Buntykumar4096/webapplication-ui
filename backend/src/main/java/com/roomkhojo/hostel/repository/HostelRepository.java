package com.roomkhojo.hostel.repository;

import java.util.List;
import java.util.Map;

import org.springframework.jdbc.support.GeneratedKeyHolder;
import org.springframework.jdbc.support.KeyHolder;
import org.springframework.jdbc.core.namedparam.MapSqlParameterSource;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.stereotype.Repository;

@Repository
public class HostelRepository {
    private final NamedParameterJdbcTemplate jdbc;

    public HostelRepository(NamedParameterJdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    public NamedParameterJdbcTemplate jdbc() {
        return jdbc;
    }

    public long create(long ownerId, MapSqlParameterSource parameters) {
        KeyHolder keys = new GeneratedKeyHolder();
        jdbc.update("""
            INSERT INTO properties(
              owner_user_id,title,category,city,locality,monthly_rent_paise,description,
              latitude,longitude,address,pin_code,location_shared,moderation_status,
              listing_kind,hostel_category,hostel_rules,entry_time,exit_time,
              security_deposit_paise,admission_fee_paise,nearby_colleges,nearby_coaching,
              nearby_landmarks,created_by_user_id,updated_by_user_id
            ) VALUES (
              :ownerId,:title,:category,:city,:locality,:rent,:description,
              :latitude,:longitude,:address,:pinCode,:locationShared,'APPROVED',
              :listingKind,:hostelCategory,:rules,:entryTime,:exitTime,
              :securityDeposit,:admissionFee,:nearbyColleges,:nearbyCoaching,
              :nearbyLandmarks,:ownerId,:ownerId
            )
            """, parameters, keys, new String[]{"property_id"});
        return java.util.Objects.requireNonNull(keys.getKey()).longValue();
    }

    public void addRoom(long propertyId, long ownerId, com.roomkhojo.hostel.dto.HostelCreateRequest.RoomType room) {
        var occupied = room.occupiedBeds();
        String status = occupied >= room.totalBeds() ? "FULL" : occupied == 0 ? "AVAILABLE" : "LIMITED";
        jdbc.update("""
            INSERT INTO hostel_room_types(
              property_id,room_type_name,monthly_rent_paise,total_rooms,total_beds,occupied_beds,
              ac_type,bathroom_type,food_included,availability_status,description
            ) VALUES (
              :propertyId,:name,:rent,:rooms,:beds,:occupied,:acType,:bathroom,:food,:status,:description
            )
            """, new MapSqlParameterSource()
              .addValue("propertyId", propertyId).addValue("name", room.name().trim())
              .addValue("rent", room.monthlyRentPaise()).addValue("rooms", room.totalRooms())
              .addValue("beds", room.totalBeds()).addValue("occupied", occupied)
              .addValue("acType", room.acType()).addValue("bathroom", room.bathroomType())
              .addValue("food", room.foodIncluded()).addValue("status", status)
              .addValue("description", room.description() == null ? "" : room.description().trim()));
    }

    public void addFacilities(long propertyId, List<String> facilities) {
        if (facilities == null || facilities.isEmpty()) return;
        jdbc.update("""
            INSERT IGNORE INTO property_hostel_facilities(property_id,facility_id)
            SELECT :propertyId,facility_id
            FROM hostel_facility_options
            WHERE facility_code IN (:facilities) AND is_active=TRUE
            """, Map.of("propertyId", propertyId, "facilities", facilities));
    }

    public void addOwnerRole(long ownerId) {
        jdbc.update("""
            INSERT IGNORE INTO user_roles(user_id,role_id,created_by_user_id,updated_by_user_id)
            SELECT :ownerId,role_id,:ownerId,:ownerId
            FROM roles WHERE role_code='OWNER' AND status='ACTIVE'
            """, Map.of("ownerId", ownerId));
    }

    public List<Map<String, Object>> mine(long ownerId) {
        return jdbc.queryForList("""
            SELECT p.property_id id,p.title name,p.listing_kind listingKind,p.hostel_category category,
                   p.city,p.locality,p.monthly_rent_paise startingRentPaise,p.status,p.moderation_status moderationStatus,
                   COALESCE(SUM(r.total_beds),0) totalBeds,
                   COALESCE(SUM(r.occupied_beds),0) occupiedBeds,
                   COALESCE(SUM(r.total_beds-r.occupied_beds),0) vacantBeds
            FROM properties p
            LEFT JOIN hostel_room_types r ON r.property_id=p.property_id
            WHERE p.owner_user_id=:ownerId AND p.is_active=TRUE AND p.listing_kind IN ('HOSTEL','PG')
            GROUP BY p.property_id,p.title,p.listing_kind,p.hostel_category,p.city,p.locality,
                     p.monthly_rent_paise,p.status,p.moderation_status
            ORDER BY p.property_id DESC
            """, Map.of("ownerId", ownerId));
    }

    public int updateOccupiedBeds(long ownerId, long propertyId, long roomTypeId, int occupiedBeds) {
        var owned = jdbc.queryForList("""
            SELECT r.hostel_room_type_id
            FROM hostel_room_types r JOIN properties p ON p.property_id=r.property_id
            WHERE p.owner_user_id=:ownerId AND p.property_id=:propertyId AND r.hostel_room_type_id=:roomTypeId
            FOR UPDATE
            """, Map.of("ownerId", ownerId, "propertyId", propertyId, "roomTypeId", roomTypeId));
        if (owned.isEmpty()) return 0;
        Integer total = jdbc.queryForObject("""
            SELECT total_beds FROM hostel_room_types WHERE hostel_room_type_id=:roomTypeId
            """, Map.of("roomTypeId", roomTypeId), Integer.class);
        if (occupiedBeds < 0 || occupiedBeds > total) {
            throw new IllegalArgumentException("Occupied beds must be between zero and total beds");
        }
        String status = occupiedBeds >= total ? "FULL" : occupiedBeds == 0 ? "AVAILABLE" : "LIMITED";
        return jdbc.update("""
            UPDATE hostel_room_types
            SET occupied_beds=:occupiedBeds,availability_status=:status,updated_at=CURRENT_TIMESTAMP(6)
            WHERE hostel_room_type_id=:roomTypeId
            """, Map.of("occupiedBeds", occupiedBeds, "status", status, "roomTypeId", roomTypeId));
    }
}
