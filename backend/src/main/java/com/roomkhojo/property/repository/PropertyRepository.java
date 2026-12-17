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
                .addValue("latitude", request.latitude()).addValue("longitude", request.longitude())
                .addValue("address", request.address() == null ? null : request.address().trim()).addValue("pinCode", request.pinCode())
                .addValue("phone", request.contactPhone() == null || request.contactPhone().isBlank() ? null : request.contactPhone())
                .addValue("consent", request.contactPhone() != null && !request.contactPhone().isBlank() && request.contactConsent());
        KeyHolder keys = new GeneratedKeyHolder();
        jdbc.update("""
                INSERT INTO properties(owner_user_id, title, category, city, locality, monthly_rent_paise,
                                       description, latitude, longitude, contact_phone, contact_consent, created_by_user_id, updated_by_user_id, address, pin_code)
                VALUES (:ownerId, :title, :type, :city, :locality, :rent,
                        :description, :latitude, :longitude, :phone, :consent, :ownerId, :ownerId, :address, :pinCode)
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
        StringBuilder sql = new StringBuilder(SELECT_PROPERTY);
        MapSqlParameterSource parameters = new MapSqlParameterSource();
        String locationMatch = "FALSE";
        if (request.location() != null && !request.location().isBlank()) {
            java.util.List<String> matches = new java.util.ArrayList<>();
            String[] terms = request.location().split(",");
            for (int i = 0; i < Math.min(terms.length, 20); i++) {
                String term = terms[i].trim();
                if (term.isBlank()) continue;
                String parameter = "location" + i;
                matches.add("(p.city LIKE :" + parameter + " ESCAPE '!' OR p.locality LIKE :" + parameter
                        + " ESCAPE '!' OR p.pin_code LIKE :" + parameter + " ESCAPE '!' OR p.address LIKE :"
                        + parameter + " ESCAPE '!')");
                parameters.addValue(parameter, "%" + term.replace("!", "!!").replace("%", "!%")
                        .replace("_", "!_") + "%");
            }
            if (!matches.isEmpty()) locationMatch = "(" + String.join(" OR ", matches) + ")";
        }
        sql.append(", ").append(locationMatch).append(" AS location_match ");
        if (request.lat() != null) {
            sql.append("""
                    , (6371 * 2 * ASIN(SQRT(LEAST(1,
                      POW(SIN(RADIANS(p.latitude - :lat) / 2), 2)
                      + COS(RADIANS(:lat)) * COS(RADIANS(p.latitude))
                      * POW(SIN(RADIANS(p.longitude - :lon) / 2), 2))))) distance_km
                    """);
            parameters.addValue("lat", request.lat()).addValue("lon", request.lon());
        } else {
            sql.append(", NULL distance_km");
        }
        sql.append(" FROM properties p WHERE p.status = 'PUBLISHED' AND p.is_active = TRUE AND p.moderation_status='APPROVED' AND EXISTS (SELECT 1 FROM users visible_owner WHERE visible_owner.user_id=p.owner_user_id AND visible_owner.status='ACTIVE' AND visible_owner.is_active=TRUE)");
        if (request.maxRentPaise() != null) {
            sql.append(" AND p.monthly_rent_paise <= :maxRent");
            parameters.addValue("maxRent", request.maxRentPaise());
        }
        if (request.type() != null && !request.type().isBlank()) {
            sql.append(" AND p.category = :type");
            parameters.addValue("type", request.type());
        }
        if (request.lat() != null) {
            sql.append(" HAVING distance_km <= :radius OR (distance_km IS NULL AND location_match = TRUE) ORDER BY distance_km IS NULL, distance_km ASC, p.property_id DESC");
            parameters.addValue("radius", request.radiusKm());
        } else {
            sql.append(request.location() == null || request.location().isBlank() ? "" : " HAVING location_match = TRUE");
            sql.append(" ORDER BY p.created_at DESC, p.property_id DESC");
        }
        sql.append(" LIMIT :size OFFSET :offset");
        parameters.addValue("size", request.size()).addValue("offset", request.page() * request.size());
        return jdbc.query(sql.toString(), parameters, mapper);
    }

    public Optional<PropertyResponse> findPublished(long id) {
        return jdbc.query(SELECT_WITHOUT_DISTANCE + """
                FROM properties p WHERE p.property_id = :id AND p.status = 'PUBLISHED' AND p.is_active = TRUE AND p.moderation_status='APPROVED' AND EXISTS (SELECT 1 FROM users visible_owner WHERE visible_owner.user_id=p.owner_user_id AND visible_owner.status='ACTIVE' AND visible_owner.is_active=TRUE)
                """, Map.of("id", id), mapper).stream().findFirst();
    }

    public List<PropertyResponse> findByOwner(long ownerId) {
        return jdbc.query(SELECT_WITHOUT_DISTANCE + """
                FROM properties p WHERE p.owner_user_id = :ownerId AND p.status IN ('PUBLISHED', 'BOOKED') AND p.is_active = TRUE
                ORDER BY p.property_id DESC
                """, Map.of("ownerId", ownerId), mapper);
    }

    public int setAvailability(long ownerId, long id, boolean available) {
        return jdbc.update("""
                UPDATE properties SET status=:status, updated_by_user_id=:owner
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
                        rs.getString("contact_phone"), rs.getBoolean("contact_consent"), rs.getString("address"), rs.getString("pin_code")))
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
                .addValue("latitude", request.latitude()).addValue("longitude", request.longitude()).addValue("address", request.address())
                .addValue("pin", request.pinCode()).addValue("phone", request.contactPhone() == null || request.contactPhone().isBlank() ? null : request.contactPhone())
                .addValue("consent", request.contactPhone() != null && !request.contactPhone().isBlank() && request.contactConsent());
        jdbc.update("""
                UPDATE properties SET title=:title, category=:category, city=:city, locality=:locality, monthly_rent_paise=:rent,
                description=:description, latitude=:latitude, longitude=:longitude, address=:address, pin_code=:pin,
                contact_phone=:phone, contact_consent=:consent, updated_by_user_id=:owner, moderation_status='PENDING_REVIEW', moderation_reason=NULL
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
                  AND ((p.status='PUBLISHED' AND p.moderation_status='APPROVED' AND EXISTS (SELECT 1 FROM users visible_owner WHERE visible_owner.user_id=p.owner_user_id AND visible_owner.status='ACTIVE' AND visible_owner.is_active=TRUE)) OR p.owner_user_id=:userId)
                ORDER BY i.sort_order, i.property_image_id
                """, parameters, (rs, row) -> "/api/v1/properties/images/" + rs.getLong(1));
    }

    public Optional<String> findImageKey(long id) {
        return jdbc.query("""
                SELECT i.storage_key FROM property_images i JOIN properties p ON p.property_id = i.property_id
                WHERE i.property_image_id = :id AND i.status = 'ACTIVE' AND p.status IN ('PUBLISHED', 'BOOKED') AND p.is_active = TRUE AND i.storage_key IS NOT NULL
                """, Map.of("id", id), (rs, rowNum) -> rs.getString(1)).stream().findFirst();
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
