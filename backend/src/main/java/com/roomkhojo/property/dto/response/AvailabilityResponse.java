package com.roomkhojo.property.dto.response;
import java.time.*;
import java.time.temporal.ChronoUnit;
public record AvailabilityResponse(String status, LocalDate expectedDate, boolean advanceEnquiries,
 boolean advanceVisits, boolean occupantConsent, String remarks, long version, boolean confirmationPending, Long daysRemaining) {
 public static final ZoneId ZONE=ZoneId.of("Asia/Kolkata");
 public static LocalDate today(){return LocalDate.now(ZONE);}
 public static AvailabilityResponse of(String status,LocalDate date,boolean enquiries,boolean visits,boolean consent,String remarks,long version){
  boolean upcoming="UPCOMING_VACANCY".equals(status);long days=date==null?0:ChronoUnit.DAYS.between(today(),date);
  return new AvailabilityResponse(status,date,enquiries,visits,consent,remarks,version,upcoming&&date!=null&&!date.isAfter(today()),upcoming&&date!=null?Math.max(0,days):null);
 }
 public static AvailabilityResponse legacy(String status){return of("BOOKED".equals(status)?"OCCUPIED":"AVAILABLE_NOW",null,true,false,false,"",0);}
}
