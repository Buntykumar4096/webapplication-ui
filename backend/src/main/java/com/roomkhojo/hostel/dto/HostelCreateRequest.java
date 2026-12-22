package com.roomkhojo.hostel.dto;

import java.math.BigDecimal;
import java.util.List;

import jakarta.validation.Valid;
import jakarta.validation.constraints.AssertTrue;
import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.PositiveOrZero;
import jakarta.validation.constraints.Size;

public record HostelCreateRequest(
    @NotBlank @Size(max=100) String name,
    @NotBlank @Pattern(regexp="HOSTEL|PG") String listingKind,
    @NotBlank @Pattern(regexp="BOYS|GIRLS|COED") String category,
    @Size(max=500) String description,
    @NotBlank @Size(max=100) String city,
    @NotBlank @Size(max=100) String locality,
    @Size(max=300) String address,
    @Pattern(regexp="(?:[1-9][0-9]{5})?") String pinCode,
    @DecimalMin("-90") @DecimalMax("90") BigDecimal latitude,
    @DecimalMin("-180") @DecimalMax("180") BigDecimal longitude,
    boolean locationShared,
    @Size(max=2000) String rules,
    String entryTime,
    String exitTime,
    @NotNull @jakarta.validation.constraints.PositiveOrZero Long securityDepositPaise,
    @NotNull @jakarta.validation.constraints.PositiveOrZero Long admissionFeePaise,
    @Size(max=1000) String nearbyColleges,
    @Size(max=1000) String nearbyCoaching,
    @Size(max=1000) String nearbyLandmarks,
    @NotEmpty List<@Valid RoomType> roomTypes,
    List<@Size(max=50) String> facilities
) {
    public record RoomType(
        @NotBlank @Size(max=50) String name,
        @NotNull @Positive Long monthlyRentPaise,
        @NotNull @jakarta.validation.constraints.PositiveOrZero Integer totalRooms,
        @NotNull @Positive Integer totalBeds,
        @NotNull @jakarta.validation.constraints.PositiveOrZero Integer occupiedBeds,
        @NotBlank @Pattern(regexp="AC|NON_AC") String acType,
        @NotBlank @Pattern(regexp="ATTACHED|COMMON") String bathroomType,
        boolean foodIncluded,
        @Size(max=1000) String description
    ) {}

    @AssertTrue(message="Occupied beds cannot exceed total beds")
    public boolean isBedCapacityValid() {
        return roomTypes == null || roomTypes.stream().allMatch(room ->
            room.occupiedBeds() <= room.totalBeds());
    }

    public HostelCreateRequest {
        facilities = facilities == null ? List.of() : List.copyOf(facilities);
        roomTypes = roomTypes == null ? List.of() : List.copyOf(roomTypes);
    }
}
