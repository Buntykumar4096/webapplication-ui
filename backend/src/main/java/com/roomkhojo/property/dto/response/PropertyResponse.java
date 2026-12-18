package com.roomkhojo.property.dto.response;

import java.time.Instant;

public record PropertyResponse(long id, String title, String type, String city, String locality,
        long monthlyRentPaise, String description, String imageUrl, Double distanceKm, Instant createdAt,
        String address, String pinCode, String status, String moderationStatus, String moderationReason, Double latitude, Double longitude, boolean locationShared) {
    public PropertyResponse(long id,String title,String type,String city,String locality,long monthlyRentPaise,String description,String imageUrl,Double distanceKm,Instant createdAt,String address,String pinCode,String status){this(id,title,type,city,locality,monthlyRentPaise,description,imageUrl,distanceKm,createdAt,address,pinCode,status,"APPROVED",null,null,null,false);}
}
