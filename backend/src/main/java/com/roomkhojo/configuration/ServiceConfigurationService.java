package com.roomkhojo.configuration;

import java.util.Map;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import com.roomkhojo.admin.service.AdminAuthService;

@Service
public class ServiceConfigurationService {
    private final ServiceConfigurationRepository repository;
    private final AdminAuthService auth;

    public ServiceConfigurationService(ServiceConfigurationRepository repository, AdminAuthService auth) {
        this.repository = repository;
        this.auth = auth;
    }

    public Map<String, Object> view(long actor) {
        auth.require(actor, "SERVICES");
        return Map.of(
            "locations", repository.locations(),
            "services", repository.services(),
            "capabilities", repository.capabilities(),
            "packages", repository.packages()
        );
    }

    @Transactional
    public void publishService(long actor, String stableId, long locationId, String status,
                               long pricePaise, Integer durationDays, String reason) {
        auth.require(actor, "PUBLISH_CONFIG");
        if (pricePaise < 0) throw bad("Price cannot be negative");
        if (durationDays != null && durationDays < 1) throw bad("Duration must be positive");
        if (!java.util.Set.of("ACTIVE", "COMING_SOON", "DISABLED", "TEMPORARILY_PAUSED", "SCHEDULED").contains(status)) {
            throw bad("Invalid service status");
        }
        var serviceRows = repository.jdbc().queryForList(
            "SELECT service_id FROM marketplace_services WHERE stable_service_id=:stableId FOR UPDATE",
            Map.of("stableId", stableId)
        );
        if (serviceRows.isEmpty()) throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Service not found");
        long serviceId = ((Number) serviceRows.get(0).get("service_id")).longValue();

        if ("ACTIVE".equals(status)) {
            var unsupported = repository.jdbc().queryForList("""
                SELECT c.capability_code
                FROM marketplace_service_capabilities sc
                JOIN service_capabilities c ON c.capability_id=sc.capability_id
                WHERE sc.service_id=:serviceId
                  AND (c.implemented=FALSE OR c.operational_status<>'AVAILABLE')
                """, Map.of("serviceId", serviceId), String.class);
            if (!unsupported.isEmpty()) {
                throw bad("Development-required capabilities prevent activation: " + String.join(", ", unsupported));
            }
        }

        var locationCount = repository.jdbc().queryForObject(
            "SELECT COUNT(*) FROM locations WHERE location_id=:locationId AND is_active=TRUE",
            Map.of("locationId", locationId), Integer.class
        );
        if (locationCount != 1) throw bad("Location is unavailable");

        var versionRows = repository.jdbc().queryForList(
            "SELECT COALESCE(MAX(configuration_version),0) version FROM service_location_configurations WHERE service_id=:serviceId AND location_id=:locationId",
            Map.of("serviceId", serviceId, "locationId", locationId)
        );
        int version = ((Number) versionRows.get(0).get("version")).intValue() + 1;
        repository.jdbc().update(
            "UPDATE service_location_configurations SET configuration_status='ARCHIVED' WHERE service_id=:serviceId AND location_id=:locationId AND configuration_status IN ('PUBLISHED','SCHEDULED','DRAFT')",
            Map.of("serviceId", serviceId, "locationId", locationId)
        );
        var params = new org.springframework.jdbc.core.namedparam.MapSqlParameterSource()
            .addValue("serviceId", serviceId).addValue("locationId", locationId)
            .addValue("version", version).addValue("status", "PUBLISHED")
            .addValue("pricePaise", pricePaise).addValue("durationDays", durationDays)
            .addValue("actor", actor).addValue("reason", reason == null ? "" : reason);
        repository.jdbc().update("""
            INSERT INTO service_location_configurations
              (service_id,location_id,configuration_version,configuration_status,price_paise,currency,duration_days,benefits,effective_from,published_at,published_by_user_id)
            VALUES
              (:serviceId,:locationId,:version,:status,:pricePaise,'INR',:durationDays,'{}',CURRENT_TIMESTAMP(6),CURRENT_TIMESTAMP(6),:actor)
            """, params);
        repository.jdbc().update("""
            UPDATE marketplace_services
            SET service_status=:status,launch_at=CASE WHEN :status='SCHEDULED' THEN CURRENT_TIMESTAMP(6) ELSE launch_at END,
                updated_at=CURRENT_TIMESTAMP(6)
            WHERE service_id=:serviceId
            """, Map.of("status", status, "serviceId", serviceId));
        repository.jdbc().update("""
            INSERT INTO audit_logs(user_id,event_type,entity_table,entity_id,change_summary,created_by_user_id,updated_by_user_id,previous_status,new_status,reason)
            VALUES (:actor,'SERVICE_CONFIGURATION_PUBLISHED','marketplace_services',:serviceId,:reason,:actor,:actor,null,:status,:reason)
            """, Map.of("actor", actor, "serviceId", serviceId, "reason", reason == null ? "" : reason, "status", status));
    }

    private ResponseStatusException bad(String message) {
        return new ResponseStatusException(HttpStatus.BAD_REQUEST, message);
    }
}
