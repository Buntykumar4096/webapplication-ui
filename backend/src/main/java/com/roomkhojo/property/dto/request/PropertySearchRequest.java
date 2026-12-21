package com.roomkhojo.property.dto.request;
import java.time.LocalDate;
public record PropertySearchRequest(String location, Long maxRentPaise, String type,
 Double lat, Double lon, double radiusKm, int page, int size, String availability, LocalDate moveInDate, String tenant) {
 public PropertySearchRequest(String location,Long rent,String type,Double lat,Double lon,double radius,int page,int size,String availability,LocalDate moveInDate){this(location,rent,type,lat,lon,radius,page,size,availability,moveInDate,null);}
 public PropertySearchRequest(String location,Long rent,String type,Double lat,Double lon,double radius,int page,int size){this(location,rent,type,lat,lon,radius,page,size,"ALL",null);}
}
