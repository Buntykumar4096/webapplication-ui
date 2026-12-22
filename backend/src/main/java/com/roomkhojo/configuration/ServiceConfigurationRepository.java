package com.roomkhojo.configuration;

import java.util.List;
import java.util.Map;

import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.stereotype.Repository;

@Repository
public class ServiceConfigurationRepository {
    private final NamedParameterJdbcTemplate jdbc;

    public ServiceConfigurationRepository(NamedParameterJdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    public NamedParameterJdbcTemplate jdbc() {
        return jdbc;
    }

    public List<Map<String, Object>> locations() {
        return jdbc.queryForList("""
            SELECT location_id id,parent_location_id parentId,location_level level,country,state_name state,
                   city_name city,locality_name locality,pin_code pinCode,is_active active,
                   emergency_suspended emergencySuspended
            FROM locations
            ORDER BY location_level,city_name,locality_name
            """, Map.of());
    }

    public List<Map<String, Object>> services() {
        return jdbc.queryForList("""
            SELECT s.service_id id,s.stable_service_id stableId,s.service_name name,s.description,
                   s.icon,s.category,s.service_type serviceType,s.target_customer_type targetCustomerType,
                   s.applicable_property_types applicablePropertyTypes,s.pricing_model pricingModel,
                   s.service_status status,s.operational_ready operationalReady,s.launch_at launchAt,
                   s.display_order displayOrder,
                   c.location_id locationId,c.configuration_status locationStatus,c.price_paise pricePaise,
                   c.currency,c.duration_days durationDays,c.configuration_version configurationVersion
            FROM marketplace_services s
            LEFT JOIN service_location_configurations c
              ON c.service_id=s.service_id AND c.configuration_status='PUBLISHED'
            ORDER BY s.display_order,s.service_id,c.location_id
            """, Map.of());
    }

    public List<Map<String, Object>> capabilities() {
        return jdbc.queryForList("""
            SELECT capability_id id,capability_code code,capability_name name,implemented,
                   operational_status operationalStatus,description
            FROM service_capabilities
            ORDER BY capability_code
            """, Map.of());
    }

    public List<Map<String, Object>> packages() {
        return jdbc.queryForList("""
            SELECT p.package_id id,p.stable_package_id stableId,p.package_name name,p.description,
                   p.package_status status,p.package_version version,p.price_paise pricePaise,
                   p.currency,p.validity_days validityDays,p.effective_from effectiveFrom,
                   p.effective_to effectiveTo,p.published_at publishedAt
            FROM subscription_packages p
            ORDER BY p.stable_package_id,p.package_version DESC
            """, Map.of());
    }

    public List<Map<String, Object>> packageBenefits(long packageId) {
        return jdbc.queryForList("""
            SELECT c.capability_code code,c.capability_name name,pb.included,
                   pb.benefit_duration_days durationDays,pb.usage_limit usageLimit,
                   pb.benefit_metadata metadata,c.implemented
            FROM subscription_package_benefits pb
            JOIN service_capabilities c ON c.capability_id=pb.capability_id
            WHERE pb.package_id=:packageId
            ORDER BY c.capability_code
            """, Map.of("packageId", packageId));
    }
}
