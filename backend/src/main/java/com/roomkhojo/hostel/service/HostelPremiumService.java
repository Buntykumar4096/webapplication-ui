package com.roomkhojo.hostel.service;

import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import org.springframework.http.HttpStatus;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@Service
public class HostelPremiumService {
    private final NamedParameterJdbcTemplate jdbc;
    private final boolean simulatedPaymentsEnabled;

    public HostelPremiumService(
        NamedParameterJdbcTemplate jdbc,
        @Value("${app.hostel.simulated-payments-enabled:false}") boolean simulatedPaymentsEnabled
    ) {
        this.jdbc = jdbc;
        this.simulatedPaymentsEnabled=simulatedPaymentsEnabled;
    }

    @Transactional(readOnly=true)
    public Map<String,Object> plan(long userId) {
        var rows=jdbc.queryForList("""
            SELECT p.package_id,p.package_version,p.price_paise,p.validity_days,p.description,
                   c.capability_code,IFNULL(pb.benefit_duration_days,p.validity_days) benefitDurationDays,
                   pb.usage_limit
            FROM subscription_packages p
            LEFT JOIN subscription_package_benefits pb ON pb.package_id=p.package_id
            LEFT JOIN service_capabilities c ON c.capability_id=pb.capability_id
            WHERE p.stable_package_id='hostel_premium' AND p.package_status='ACTIVE'
            ORDER BY p.package_version DESC,c.capability_code
            """,Map.of());
        if(rows.isEmpty())throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE,"Hostel Premium is unavailable");
        var first=rows.get(0);
        List<String> benefits=rows.stream().map(r->(String)r.get("capability_code")).filter(v->v!=null).distinct().toList();
        return Map.of(
            "name","Hostel Premium",
            "pricePaise",first.get("price_paise"),
            "validityDays",first.get("validity_days"),
            "dailyEquivalentPaise",((Number)first.get("price_paise")).doubleValue()/((Number)first.get("validity_days")).doubleValue(),
            "benefits",benefits,
            "paymentMode",simulatedPaymentsEnabled?"SIMULATED_DEVELOPMENT_ONLY":"UNAVAILABLE",
            "automaticRenewal",false
        );
    }

    @Transactional(readOnly=true)
    public Map<String,Object> status(long userId,long propertyId) {
        var rows=jdbc.queryForList("""
            SELECT s.subscription_id,s.owner_user_id,s.property_id,s.purchased_price_paise,
                   s.currency,s.starts_at,s.expires_at,s.subscription_status,s.benefit_snapshot
            FROM hostel_subscriptions s
            WHERE s.owner_user_id=:userId AND s.property_id=:propertyId
            ORDER BY s.subscription_id DESC LIMIT 1
            """,Map.of("userId",userId,"propertyId",propertyId));
        if(rows.isEmpty())return Map.of("active",false,"status","FREE","benefits",List.of());
        var row=rows.get(0);
        String status=(String)row.get("subscription_status");
        java.sql.Timestamp expires=(java.sql.Timestamp)row.get("expires_at");
        boolean active="ACTIVE".equals(status)&&expires.toInstant().isAfter(Instant.now());
        long remaining=Math.max(0,ChronoUnit.DAYS.between(Instant.now(),expires.toInstant()));
        return Map.of(
            "active",active,"status",active?"PREMIUM":"EXPIRED",
            "expiresAt",expires.toInstant().toString(),"remainingDays",remaining,
            "pricePaise",row.get("purchased_price_paise"),"benefits",active?List.of(
                "direct_call","search_promotion","featured_placement","find_students",
                "student_matching_alerts","send_student_offers","special_offer_marketing",
                "detailed_analytics","video_upload","photo_limit","daily_offer_limit"
            ):List.of()
        );
    }

    @Transactional
    public Map<String,Object> activate(long userId,long propertyId,String activationKey) {
        if(!simulatedPaymentsEnabled) {
            throw new ResponseStatusException(
                HttpStatus.SERVICE_UNAVAILABLE,
                "Hostel Premium activation is not available until a payment flow is configured."
            );
        }
        if(propertyId<1)throw new ResponseStatusException(HttpStatus.BAD_REQUEST,"Choose a hostel or PG");
        var owned=jdbc.queryForList("""
            SELECT property_id FROM properties
            WHERE property_id=:propertyId AND owner_user_id=:userId AND is_active=TRUE
              AND listing_kind IN ('HOSTEL','PG') FOR UPDATE
            """,Map.of("propertyId",propertyId,"userId",userId));
        if(owned.isEmpty())throw new ResponseStatusException(HttpStatus.NOT_FOUND,"Hostel not found");

        var existing=jdbc.queryForList("""
            SELECT subscription_id FROM hostel_subscriptions
            WHERE owner_user_id=:userId AND property_id=:propertyId
              AND subscription_status='ACTIVE' AND expires_at>CURRENT_TIMESTAMP(6)
            FOR UPDATE
            """,Map.of("propertyId",propertyId,"userId",userId));
        if(!existing.isEmpty())return Map.of("activated",false,"subscriptionId",((Number)existing.get(0).get("subscription_id")).longValue(),"message","Premium is already active");

        var packages=jdbc.queryForList("""
            SELECT package_id,package_version,price_paise,validity_days
            FROM subscription_packages
            WHERE stable_package_id='hostel_premium' AND package_status='ACTIVE'
            ORDER BY package_version DESC LIMIT 1
            """,Map.of());
        if(packages.isEmpty())throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE,"Hostel Premium is unavailable");
        var pkg=packages.get(0);
        long packageId=((Number)pkg.get("package_id")).longValue();
        int version=((Number)pkg.get("package_version")).intValue();
        long price=((Number)pkg.get("price_paise")).longValue();
        int days=((Number)pkg.get("validity_days")).intValue();
        String key=activationKey==null||activationKey.isBlank()?UUID.randomUUID().toString():activationKey.trim();
        String hash;
        try {
            hash=java.util.HexFormat.of().formatHex(
                java.security.MessageDigest.getInstance("SHA-256")
                    .digest(key.getBytes(java.nio.charset.StandardCharsets.UTF_8))
            );
        } catch(java.security.NoSuchAlgorithmException ex) {
            throw new IllegalStateException("SHA-256 is unavailable",ex);
        }
        var params=new org.springframework.jdbc.core.namedparam.MapSqlParameterSource()
            .addValue("userId",userId).addValue("propertyId",propertyId).addValue("packageId",packageId)
            .addValue("version",version).addValue("price",price).addValue("days",days)
            .addValue("hash",hash).addValue("snapshot","{}");
        var keys=new org.springframework.jdbc.support.GeneratedKeyHolder();
        jdbc.update("""
            INSERT INTO hostel_subscriptions(
              owner_user_id,property_id,package_id,package_version,purchased_price_paise,currency,
              starts_at,expires_at,payment_status,subscription_status,benefit_snapshot,activation_key
            ) VALUES (
              :userId,:propertyId,:packageId,:version,:price,'INR',CURRENT_TIMESTAMP(6),
              DATE_ADD(CURRENT_TIMESTAMP(6),INTERVAL :days DAY),'SIMULATED','ACTIVE',:snapshot,:hash
            )
            """,params,keys,new String[]{"subscription_id"});
        long subscriptionId=java.util.Objects.requireNonNull(keys.getKey()).longValue();
        jdbc.update("""
            INSERT INTO hostel_subscription_events(subscription_id,event_type,reason,created_by_user_id)
            VALUES (:subscriptionId,'ACTIVATED','Development simulated payment',:userId)
            """,Map.of("subscriptionId",subscriptionId,"userId",userId));
        return status(userId,propertyId);
    }

    @Transactional(readOnly=true)
    public Map<String,Object> dashboard(long userId) {
        var hostels=jdbc.queryForList("""
            SELECT p.property_id id,p.title name,p.city,p.locality,p.listing_kind listingKind,
                   COALESCE(SUM(r.total_beds),0) totalBeds,
                   COALESCE(SUM(r.occupied_beds),0) occupiedBeds,
                   COALESCE(SUM(r.total_beds-r.occupied_beds),0) vacantBeds
            FROM properties p
            LEFT JOIN hostel_room_types r ON r.property_id=p.property_id
            WHERE p.owner_user_id=:userId AND p.is_active=TRUE AND p.listing_kind IN ('HOSTEL','PG')
            GROUP BY p.property_id,p.title,p.city,p.locality,p.listing_kind
            ORDER BY p.property_id DESC
            """,Map.of("userId",userId));
        return Map.of("hostels",hostels,"message","Hostel owner dashboard");
    }
}
