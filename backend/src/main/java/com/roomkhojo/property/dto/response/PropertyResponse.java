package com.roomkhojo.property.dto.response;

import java.time.Instant;

public record PropertyResponse(long id, String title, String type, String city, String locality,
        long monthlyRentPaise, String description, String imageUrl, Double distanceKm, Instant createdAt,
        String address, String pinCode, String status) {
}
