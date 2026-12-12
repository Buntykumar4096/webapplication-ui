package com.roomkhojo.property.repository;

import java.util.List;
import java.util.Map;

import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.stereotype.Repository;

@Repository
public class LegacyImageRepository {

    private final NamedParameterJdbcTemplate jdbc;

    public LegacyImageRepository(NamedParameterJdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    public List<Long> findPendingIds() {
        return jdbc.queryForList("""
                SELECT property_image_id FROM property_images WHERE storage_key IS NULL AND image_data IS NOT NULL
                """, Map.of(), Long.class);
    }

    public List<byte[]> lockImage(long id) {
        return jdbc.query("""
                SELECT image_data FROM property_images WHERE property_image_id = :id AND storage_key IS NULL FOR UPDATE
                """, Map.of("id", id), (rs, rowNum) -> rs.getBytes(1));
    }

    public void markMigrated(long id, String storageKey) {
        jdbc.update("UPDATE property_images SET storage_key = :key, image_data = NULL WHERE property_image_id = :id",
                Map.of("key", storageKey, "id", id));
    }
}
