package com.roomkhojo.property.dto.request;

public record PropertySearchRequest(String location, Long maxRentPaise, String type,
        Double lat, Double lon, double radiusKm, int page, int size) {
}
