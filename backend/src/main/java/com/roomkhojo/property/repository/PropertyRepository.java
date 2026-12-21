package com.roomkhojo.property.repository;

import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Optional;

import org.springframework.jdbc.core.namedparam.MapSqlParameterSource;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.jdbc.support.GeneratedKeyHolder;
import org.springframework.jdbc.support.KeyHolder;
import org.springframework.stereotype.Repository;

import com.roomkhojo.property.dto.request.PropertyCreateRequest;
import com.roomkhojo.property.dto.request.PropertySearchRequest;
import com.roomkhojo.property.dto.response.PropertyResponse;
import com.roomkhojo.property.mapper.PropertyRowMapper;

@Repository
public class PropertyRepository {

    private static final String SELECT_PROPERTY = """
            SELECT p.*, (SELECT i.property_image_id FROM property_images i WHERE i.property_id = p.property_id AND i.status = 'ACTIVE'
                         ORDER BY i.sort_order, i.property_image_id LIMIT 1) image_id
            """;
    private static final String SELECT_WITHOUT_DISTANCE = SELECT_PROPERTY + ", NULL distance_km ";

    private final NamedParameterJdbcTemplate jdbc;
    private final PropertyRowMapper mapper;

    public PropertyRepository(NamedParameterJdbcTemplate jdbc, PropertyRowMapper mapper) {
        this.jdbc = jdbc;
        this.mapper = mapper;
    }

    public long create(long ownerId, PropertyCreateRequest request) {
        MapSqlParameterSource parameters = new MapSqlParameterSource()
                .addValue("ownerId", ownerId).addValue("title", request.title().trim())
                .addValue("type", request.type().trim()).addValue("city", request.city().trim())
                .addValue("locality", request.locality().trim()).addValue("rent", request.monthlyRentPaise())
                .addValue("description", request.description() == null ? "" : request.description().trim())
                .addValue("badges",com.roomkhojo.property.dto.PropertyBadges.encode(request.badges())).addValue("negotiable",request.negotiable() || request.badges().contains("Negotiable")).addValue("locationShared", request.locationShared()).addValue("latitude", request.latitude()).addValue("longitude", request.longitude())
                .addValue("address", request.address() == null ? null : request.address().trim()).addValue("pinCode", request.pinCode())
                .addValue("phone", request.contactPhone() == null || request.contactPhone().isBlank() ? null : request.contactPhone())
                .addValue("consent", false);
        KeyHolder keys = new GeneratedKeyHolder();
        jdbc.update("""
                INSERT INTO properties(owner_user_id, title, category, city, locality, monthly_rent_paise,
                                       description, latitude, longitude, contact_phone, contact_consent, created_by_user_id, updated_by_user_id, address, pin_code, moderation_status, location_shared, negotiable, badges)
                VALUES (:ownerId, :title, :type, :city, :locality, :rent,
                        :description, :latitude, :longitude, :phone, :consent, :ownerId, :ownerId, :address, :pinCode, 'APPROVED', :locationShared, :negotiable, :badges)
                """, parameters, keys, new String[] {"property_id"});
        return Objects.requireNonNull(keys.getKey()).longValue();
    }

    public void addImage(long propertyId, String storageKey, int sortOrder, long ownerId, long size, String hash) {
        KeyHolder keys = new GeneratedKeyHolder();
        MapSqlParameterSource parameters = new MapSqlParameterSource()
                .addValue("propertyId", propertyId).addValue("storageKey", storageKey)
                .addValue("sortOrder", sortOrder).addValue("ownerId", ownerId)
                .addValue("size", size).addValue("hash", hash);
        jdbc.update("""
                INSERT INTO property_images(property_id, storage_key, sort_order, file_name, mime_type,
                    file_size_bytes, file_hash, uploaded_by_user_id, created_by_user_id, updated_by_user_id)
                VALUES (:propertyId, :storageKey, :sortOrder, :storageKey, 'image/jpeg',
                    :size, :hash, :ownerId, :ownerId, :ownerId)
                """, parameters, keys, new String[] {"property_image_id"});
        long id = Objects.requireNonNull(keys.getKey()).longValue();
        jdbc.update("UPDATE property_images SET file_url = :url WHERE property_image_id = :id",
                Map.of("url", storageKey.startsWith("https://res.cloudinary.com/")
                        ? storageKey : "/api/v1/properties/images/" + id, "id", id));
    }

    public void addOwnerRole(long userId) {
        jdbc.update("""
                INSERT IGNORE INTO user_roles(user_id, role_id, created_by_user_id, updated_by_user_id)
                SELECT :userId, role_id, :userId, :userId FROM roles WHERE role_code = 'OWNER' AND status = 'ACTIVE'
                """, Map.of("userId", userId));
    }

    public List<PropertyResponse> search(PropertySearchRequest request) {
        var matcher = new com.roomkhojo.property.service.LocationMatcher(request.location());
        boolean hasText = request.location() != null && !request.location().isBlank();
        boolean radiusSelected = request.radiusKm() > 0 && request.lat() != null;
        if (!hasText && !radiusSelected) return List.of();
        StringBuilder sql = new StringBuilder("SELECT p.*, NULL image_id ");
        var parameters = new MapSqlParameterSource();
        if (request.lat() != null) {
            sql.append("""
                    , CASE WHEN p.location_shared=TRUE THEN (6371 * 2 * ASIN(SQRT(LEAST(1,
                      POW(SIN(RADIANS(p.latitude - :lat) / 2), 2)
                      + COS(RADIANS(:lat)) * COS(RADIANS(p.latitude))
                      * POW(SIN(RADIANS(p.longitude - :lon) / 2), 2))))) ELSE NULL END distance_km
                    """);
            parameters.addValue("lat", request.lat()).addValue("lon", request.lon());
        } else sql.append(", NULL distance_km");
        sql.append(" FROM properties p WHERE p.status='PUBLISHED' AND p.is_active=TRUE AND p.moderation_status='APPROVED' AND EXISTS (SELECT 1 FROM users u WHERE u.user_id=p.owner_user_id AND u.status='ACTIVE' AND u.is_active=TRUE)");
        sql.append(" AND p.availability_status<>'OCCUPIED'");
        String availability=request.availability()==null?"ALL":request.availability();
        java.time.LocalDate today=com.roomkhojo.property.dto.response.AvailabilityResponse.today();
        if("NOW".equals(availability)) sql.append(" AND p.availability_status='AVAILABLE_NOW'");
        else if("UPCOMING".equals(availability)) {
            sql.append(" AND p.availability_status='UPCOMING_VACANCY' AND p.expected_availability_date>:today");
            parameters.addValue("today",java.sql.Date.valueOf(today));
            if(request.moveInDate()!=null) {
                sql.append(" AND p.expected_availability_date<=:moveInDate");
                parameters.addValue("moveInDate",java.sql.Date.valueOf(request.moveInDate()));
            }
        }
        else if(!"ALL".equals(availability)) {
            java.time.LocalDate until="DATE".equals(availability)?request.moveInDate():today.plusDays(Integer.parseInt(availability.substring(5)));
            sql.append(" AND (p.availability_status='AVAILABLE_NOW' OR (p.availability_status='UPCOMING_VACANCY' AND p.expected_availability_date>:today AND p.expected_availability_date<=:until))");
            parameters.addValue("today",java.sql.Date.valueOf(today)).addValue("until",java.sql.Date.valueOf(until));
        }
        String tenantBadge = switch(request.tenant()==null?"":request.tenant()) {
            case "BOYS" -> "Boys Only"; case "GIRLS" -> "Girls Only"; case "FAMILY" -> "Family Only"; default -> null;
        };
        if(tenantBadge!=null) {
            sql.append(" AND FIND_IN_SET(:tenantBadge, REPLACE(p.badges,'|',','))>0");
            parameters.addValue("tenantBadge",tenantBadge);
        }
        if (request.maxRentPaise() != null) {
            sql.append(" AND p.monthly_rent_paise <= :maxRent");
            parameters.addValue("maxRent", request.maxRentPaise());
        }
        if (request.type() != null && !request.type().isBlank()) {
            sql.append(" AND p.category=:type"); parameters.addValue("type", request.type());
        }
        sql.append(" AND p.property_id > :cursor");
        if (radiusSelected) {
            sql.append(" HAVING distance_km <= :radius"); parameters.addValue("radius", request.radiusKm());
        }
        sql.append(" ORDER BY p.property_id LIMIT 500");
        record Match(PropertyResponse room, int score) {}
        java.util.Comparator<Match> bestFirst = java.util.Comparator.comparingInt(Match::score).reversed()
                .thenComparing(m -> m.room().distanceKm(), java.util.Comparator.nullsLast(java.util.Comparator.naturalOrder()))
                .thenComparing(m -> m.room().createdAt(), java.util.Comparator.reverseOrder())
                .thenComparing(m -> m.room().id(), java.util.Comparator.reverseOrder());
        int needed = (request.page()+1)*request.size();
        var best = new java.util.PriorityQueue<Match>(Math.min(needed, 100), bestFirst.reversed());
        long cursor=0;
        // Keyset batches avoid loading every listing/photo in memory or truncating fuzzy candidates.
        while (true) {
            parameters.addValue("cursor", cursor);
            var batch=jdbc.query(sql.toString(), parameters, mapper);
            for (var room:batch) {
                int score=hasText ? matcher.score(room.city(),room.locality(),room.address(),room.pinCode()) : 1;
                if (score==0) continue;
                best.add(new Match(room,score)); if (best.size()>needed) best.poll();
            }
            if (batch.size()<500) break;
            cursor=batch.get(batch.size()-1).id();
        }
        var matches=best.stream().sorted(bestFirst).skip((long)request.page()*request.size()).toList();
        if(matches.isEmpty()) return List.of();
        var ids=matches.stream().map(m->m.room().id()).toList();
        // Fetch photo metadata only for the final page, then restore relevance order and distances.
        var photos=jdbc.query(SELECT_WITHOUT_DISTANCE+" FROM properties p WHERE p.property_id IN (:ids)",Map.of("ids",ids),mapper)
                .stream().collect(java.util.stream.Collectors.toMap(PropertyResponse::id,java.util.function.Function.identity()));
        return matches.stream().map(m->{var r=m.room();return new PropertyResponse(r.id(),r.title(),r.type(),r.city(),r.locality(),r.monthlyRentPaise(),r.description(),photos.get(r.id()).imageUrl(),r.distanceKm(),r.createdAt(),r.address(),r.pinCode(),r.status(),r.moderationStatus(),r.moderationReason(),r.latitude(),r.longitude(),r.locationShared(),r.negotiable(),r.badges(),r.availability());}).toList();
    }

    public Optional<PropertyResponse> findPublished(long id) {
        return jdbc.query(SELECT_WITHOUT_DISTANCE + """
                FROM properties p WHERE p.property_id = :id AND p.status IN ('PUBLISHED','BOOKED') AND p.is_active = TRUE AND p.moderation_status='APPROVED' AND EXISTS (SELECT 1 FROM users visible_owner WHERE visible_owner.user_id=p.owner_user_id AND visible_owner.status='ACTIVE' AND visible_owner.is_active=TRUE)
                """, Map.of("id", id), mapper).stream().findFirst();
    }

    public List<PropertyResponse> findByOwner(long ownerId) {
        return jdbc.query(SELECT_WITHOUT_DISTANCE + """
                FROM properties p WHERE p.owner_user_id = :ownerId AND p.status IN ('PUBLISHED', 'BOOKED') AND p.is_active = TRUE
                ORDER BY p.property_id DESC
                """, Map.of("ownerId", ownerId), mapper);
    }

    public Optional<PropertyResponse> findOwnedPoster(long ownerId,long id) {
        return jdbc.query(SELECT_WITHOUT_DISTANCE+" FROM properties p WHERE p.property_id=:id AND p.owner_user_id=:owner AND p.is_active=TRUE AND p.status IN ('PUBLISHED','BOOKED')",
                Map.of("id",id,"owner",ownerId),mapper).stream().findFirst();
    }

    public int setAvailability(long ownerId, long id, boolean available) {
        return jdbc.update("""
                UPDATE properties SET status=:status, availability_status=IF(:status='BOOKED','OCCUPIED','AVAILABLE_NOW'), expected_availability_date=NULL, advance_visits=FALSE, occupant_visit_consent=FALSE, availability_version=availability_version+1, updated_by_user_id=:owner
                WHERE property_id=:id AND owner_user_id=:owner AND is_active=TRUE
                  AND status IN ('PUBLISHED', 'BOOKED')
                """, Map.of("owner", ownerId, "id", id, "status", available ? "PUBLISHED" : "BOOKED"));
    }

    public boolean lockOwned(long ownerId, long id) {
        return !jdbc.queryForList("SELECT property_id FROM properties WHERE property_id=:id AND owner_user_id=:owner AND is_active=TRUE AND status IN ('PUBLISHED','BOOKED') FOR UPDATE",
                Map.of("id", id, "owner", ownerId), Long.class).isEmpty();
    }

    public Optional<PropertyCreateRequest> findOwnedFields(long ownerId, long id) {
        return jdbc.query("SELECT * FROM properties WHERE property_id=:id AND owner_user_id=:owner AND is_active=TRUE AND status IN ('PUBLISHED','BOOKED')",
                Map.of("id", id, "owner", ownerId), (rs, row) -> new PropertyCreateRequest(
                        rs.getString("title"), rs.getString("category"), rs.getString("city"), rs.getString("locality"),
                        rs.getLong("monthly_rent_paise"), rs.getString("description"), rs.getBigDecimal("latitude"), rs.getBigDecimal("longitude"),
                        rs.getString("contact_phone"), rs.getBoolean("contact_consent"), rs.getString("address"), rs.getString("pin_code"), rs.getBoolean("location_shared"),rs.getBoolean("negotiable"),com.roomkhojo.property.dto.PropertyBadges.decode(rs.getString("badges")),new com.roomkhojo.property.dto.request.AvailabilityRequest("BOOKED".equals(rs.getString("status"))?"OCCUPIED":rs.getString("availability_status"),rs.getObject("expected_availability_date",java.time.LocalDate.class),rs.getBoolean("advance_enquiries"),rs.getBoolean("advance_visits"),rs.getBoolean("occupant_visit_consent"),rs.getString("availability_remarks"))))
                .stream().findFirst();
    }

    public List<Long> activeImageIds(long id) {
        return jdbc.queryForList("SELECT property_image_id FROM property_images WHERE property_id=:id AND status='ACTIVE' ORDER BY sort_order, property_image_id", Map.of("id", id), Long.class);
    }

    public void updateOwned(long ownerId, long id, PropertyCreateRequest request) {
        var parameters = new MapSqlParameterSource().addValue("id", id).addValue("owner", ownerId)
                .addValue("title", request.title().trim()).addValue("category", request.type()).addValue("city", request.city().trim())
                .addValue("locality", request.locality().trim()).addValue("rent", request.monthlyRentPaise())
                .addValue("description", request.description() == null ? "" : request.description().trim())
                .addValue("badges",com.roomkhojo.property.dto.PropertyBadges.encode(request.badges())).addValue("negotiable",request.negotiable() || request.badges().contains("Negotiable")).addValue("locationShared", request.locationShared()).addValue("latitude", request.latitude()).addValue("longitude", request.longitude()).addValue("address", request.address())
                .addValue("pin", request.pinCode()).addValue("phone", request.contactPhone() == null || request.contactPhone().isBlank() ? null : request.contactPhone())
                .addValue("consent", false);
        jdbc.update("""
                UPDATE properties SET title=:title, category=:category, city=:city, locality=:locality, monthly_rent_paise=:rent,
                description=:description, badges=:badges, negotiable=:negotiable, location_shared=:locationShared, latitude=:latitude, longitude=:longitude, address=:address, pin_code=:pin,
                contact_phone=:phone, contact_consent=:consent, updated_by_user_id=:owner, moderation_reason=CASE WHEN moderation_status IN ('REJECTED','UNPUBLISHED') THEN moderation_reason ELSE NULL END, moderation_status=CASE WHEN moderation_status IN ('REJECTED','UNPUBLISHED') THEN moderation_status ELSE 'APPROVED' END
                WHERE property_id=:id AND owner_user_id=:owner AND is_active=TRUE
                """, parameters);
    }

    public void retainImages(long id, List<Long> retained) {
        jdbc.update("UPDATE property_images SET status='REMOVED' WHERE property_id=:id", Map.of("id", id));
        for (int index = 0; index < retained.size(); index++) {
            jdbc.update("UPDATE property_images SET status='ACTIVE', sort_order=:sort WHERE property_id=:id AND property_image_id=:image",
                    Map.of("id", id, "image", retained.get(index), "sort", index));
        }
    }

    public int removeOwned(long ownerId, long id) {
        return jdbc.update("""
                UPDATE properties SET is_active=FALSE, status='DELETED', updated_by_user_id=:owner
                WHERE property_id=:id AND owner_user_id=:owner AND is_active=TRUE
                """, Map.of("owner", ownerId, "id", id));
    }

    public List<String> findPhotoUrls(long id, Long userId) {
        var parameters = new org.springframework.jdbc.core.namedparam.MapSqlParameterSource()
                .addValue("id", id).addValue("userId", userId);
        return jdbc.query("""
                SELECT i.property_image_id FROM property_images i JOIN properties p ON p.property_id=i.property_id
                WHERE p.property_id=:id AND p.is_active=TRUE AND i.status='ACTIVE'
                  AND ((p.status IN ('PUBLISHED','BOOKED') AND p.moderation_status='APPROVED' AND EXISTS (SELECT 1 FROM users visible_owner WHERE visible_owner.user_id=p.owner_user_id AND visible_owner.status='ACTIVE' AND visible_owner.is_active=TRUE)) OR p.owner_user_id=:userId)
                ORDER BY i.sort_order, i.property_image_id
                """, parameters, (rs, row) -> "/api/v1/properties/images/" + rs.getLong(1));
    }

    public Optional<String> findImageKey(long id, Long userId) {
        return jdbc.query("""
                SELECT i.storage_key FROM property_images i JOIN properties p ON p.property_id = i.property_id
                WHERE i.property_image_id = :id AND i.status = 'ACTIVE' AND p.status IN ('PUBLISHED', 'BOOKED') AND p.is_active = TRUE AND i.storage_key IS NOT NULL
                  AND (p.owner_user_id=:userId OR (p.moderation_status='APPROVED' AND EXISTS (SELECT 1 FROM users u WHERE u.user_id=p.owner_user_id AND u.status='ACTIVE' AND u.is_active=TRUE)))
                """, new MapSqlParameterSource("id", id).addValue("userId", userId), (rs, rowNum) -> rs.getString(1)).stream().findFirst();
    }

    public Optional<String> findContact(long id) {
        return jdbc.query("""
                SELECT p.contact_phone FROM properties p
                WHERE p.property_id = :id AND p.is_active = TRUE AND p.status = 'PUBLISHED' AND p.moderation_status='APPROVED' AND EXISTS (SELECT 1 FROM users visible_owner WHERE visible_owner.user_id=p.owner_user_id AND visible_owner.status='ACTIVE' AND visible_owner.is_active=TRUE) AND contact_consent = TRUE AND contact_phone IS NOT NULL AND contact_phone <> ''
                """, Map.of("id", id), (rs, rowNum) -> rs.getString(1)).stream().findFirst();
    }

    public List<PropertyResponse> findSavedDetails(long userId) {
        return jdbc.query(SELECT_WITHOUT_DISTANCE + """
                FROM properties p JOIN saved_properties s ON s.property_id = p.property_id
                WHERE s.user_id = :userId AND p.status = 'PUBLISHED' AND p.is_active = TRUE AND p.moderation_status='APPROVED' AND EXISTS (SELECT 1 FROM users visible_owner WHERE visible_owner.user_id=p.owner_user_id AND visible_owner.status='ACTIVE' AND visible_owner.is_active=TRUE)
                ORDER BY s.created_at DESC LIMIT 100
                """, Map.of("userId", userId), mapper);
    }

    public List<Long> findSavedIds(long userId) {
        return jdbc.queryForList("SELECT property_id FROM saved_properties WHERE user_id = :userId",
                Map.of("userId", userId), Long.class);
    }

    public int save(long userId, long propertyId) {
        return jdbc.update("""
                INSERT IGNORE INTO saved_properties(user_id, property_id, created_by_user_id, updated_by_user_id)
                SELECT :userId, property_id, :userId, :userId FROM properties p WHERE property_id = :propertyId AND p.status = 'PUBLISHED' AND p.is_active = TRUE AND p.moderation_status='APPROVED' AND EXISTS (SELECT 1 FROM users visible_owner WHERE visible_owner.user_id=p.owner_user_id AND visible_owner.status='ACTIVE' AND visible_owner.is_active=TRUE)
                """, Map.of("userId", userId, "propertyId", propertyId));
    }

    public boolean isSaved(long userId, long propertyId) {
        return jdbc.queryForObject("""
                SELECT COUNT(*) FROM saved_properties WHERE user_id = :userId AND property_id = :propertyId
                """, Map.of("userId", userId, "propertyId", propertyId), Integer.class) > 0;
    }

    public void unsave(long userId, long propertyId) {
        jdbc.update("DELETE FROM saved_properties WHERE user_id = :userId AND property_id = :propertyId",
                Map.of("userId", userId, "propertyId", propertyId));
    }
}
