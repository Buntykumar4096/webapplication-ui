package com.roomkhojo.property.dto.request;

import java.math.BigDecimal;
import java.util.List;
import com.roomkhojo.property.dto.PropertyBadges;

import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.AssertTrue;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.Size;

public record PropertyCreateRequest(
        @NotBlank @Size(max = 100) String title,
        @NotBlank @Size(max = 50) String type,
        @NotBlank @Size(max = 100) String city,
        @NotBlank @Size(max = 100) String locality,
        @NotNull @Positive @Max(1000000000) Long monthlyRentPaise,
        @Size(max = 500) String description,
        @DecimalMin("-90") @DecimalMax("90") BigDecimal latitude,
        @DecimalMin("-180") @DecimalMax("180") BigDecimal longitude,
        @Pattern(regexp = "(?:[0-9]{10})?") String contactPhone,
        boolean contactConsent,
        @Size(max = 300) String address,
        @Pattern(regexp = "[1-9][0-9]{5}", message = "Enter a valid 6-digit PIN code") String pinCode, boolean locationShared, boolean negotiable, @Size(max = 14) List<String> badges, @jakarta.validation.Valid AvailabilityRequest availability) {
    public PropertyCreateRequest(String title,String type,String city,String locality,Long rent,String description,BigDecimal latitude,BigDecimal longitude,String phone,boolean consent,String address,String pinCode,boolean shared,boolean negotiable,List<String> badges) {
        this(title,type,city,locality,rent,description,latitude,longitude,phone,consent,address,pinCode,shared,negotiable,badges,null);
    }
    public PropertyCreateRequest { badges = badges == null ? List.of() : java.util.Collections.unmodifiableList(new java.util.ArrayList<>(badges)); }
    public PropertyCreateRequest(String title,String type,String city,String locality,Long rent,String description,BigDecimal latitude,BigDecimal longitude,String phone,boolean consent,String address,String pinCode,boolean shared,boolean negotiable) {
        this(title,type,city,locality,rent,description,latitude,longitude,phone,consent,address,pinCode,shared,negotiable,List.of());
    }
    @AssertTrue(message = "Choose valid room badges without duplicates")
    public boolean isBadgesValid() { return PropertyBadges.valid(badges); }


    public PropertyCreateRequest(String title,String type,String city,String locality,Long rent,String description,BigDecimal latitude,BigDecimal longitude,String phone,boolean consent,String address,String pinCode,boolean shared) {
        this(title,type,city,locality,rent,description,latitude,longitude,phone,consent,address,pinCode,shared,false);
    }

    public PropertyCreateRequest(String title,String type,String city,String locality,Long rent,String description,BigDecimal latitude,BigDecimal longitude,String phone,boolean consent,String address,String pinCode) {
        this(title,type,city,locality,rent,description,latitude,longitude,phone,consent,address,pinCode,false);
    }

    @AssertTrue(message = "Choose a room map pin before enabling location sharing")
    public boolean isSharedLocationValid() { return !locationShared || (latitude != null && longitude != null); }

    @AssertTrue(message = "Latitude and longitude must be supplied together")
    public boolean isCoordinatePairValid() {
        return (latitude == null) == (longitude == null);
    }
}
