package com.roomkhojo.property.dto.request;
import java.time.LocalDate;
import jakarta.validation.constraints.*;
public record AvailabilityRequest(
 @NotNull @Pattern(regexp="AVAILABLE_NOW|UPCOMING_VACANCY|OCCUPIED") String status,
 LocalDate expectedDate, Boolean advanceEnquiries, Boolean advanceVisits,
 Boolean occupantConsent, @Size(max=500) String remarks) {
 public boolean enquiries(){return advanceEnquiries==null||advanceEnquiries;}
 public boolean visits(){return Boolean.TRUE.equals(advanceVisits);}
 public boolean consent(){return Boolean.TRUE.equals(occupantConsent);}
 public static AvailabilityRequest now(){return new AvailabilityRequest("AVAILABLE_NOW",null,true,false,false,"");}
}
