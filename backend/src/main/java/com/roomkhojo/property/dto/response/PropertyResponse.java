package com.roomkhojo.property.dto.response;

import java.time.Instant;
import java.util.List;

public record PropertyResponse(long id, String title, String type, String city, String locality,
        long monthlyRentPaise, String description, String imageUrl, Double distanceKm, Instant createdAt,
        String address, String pinCode, String status, String moderationStatus, String moderationReason, Double latitude, Double longitude, boolean locationShared, boolean negotiable, List<String> badges, AvailabilityResponse availability) {
    public PropertyResponse(long id,String title,String type,String city,String locality,long rent,String description,String image,Double distance,Instant created,String address,String pin,String status,String moderation,String reason,Double lat,Double lng,boolean shared,boolean negotiable,List<String> badges){this(id,title,type,city,locality,rent,description,image,distance,created,address,pin,status,moderation,reason,lat,lng,shared,negotiable,badges,AvailabilityResponse.legacy(status));}
    public PropertyResponse(long id,String title,String type,String city,String locality,long rent,String description,String image,Double distance,Instant created,String address,String pin,String status,String moderation,String reason,Double lat,Double lng,boolean shared,boolean negotiable){this(id,title,type,city,locality,rent,description,image,distance,created,address,pin,status,moderation,reason,lat,lng,shared,negotiable,List.of());}

    public PropertyResponse preview() { return new PropertyResponse(id,title,type,city,locality,monthlyRentPaise,null,imageUrl,distanceKm,createdAt,null,null,status,moderationStatus,null,null,null,locationShared,negotiable,badges,availability); }
    public PropertyResponse(long id,String title,String type,String city,String locality,long rent,String description,String image,Double distance,Instant created,String address,String pin,String status,String moderation,String reason,Double lat,Double lng,boolean shared){this(id,title,type,city,locality,rent,description,image,distance,created,address,pin,status,moderation,reason,lat,lng,shared,false);}
    public PropertyResponse(long id,String title,String type,String city,String locality,long monthlyRentPaise,String description,String imageUrl,Double distanceKm,Instant createdAt,String address,String pinCode,String status){this(id,title,type,city,locality,monthlyRentPaise,description,imageUrl,distanceKm,createdAt,address,pinCode,status,"APPROVED",null,null,null,false);}
}
