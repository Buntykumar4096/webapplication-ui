package com.roomkhojo.hostel.dto;

import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.util.List;

import jakarta.validation.Validation;

import org.junit.jupiter.api.Test;

class HostelCreateRequestTest {
    @Test
    void pinCodeIsOptionalButValidatedWhenProvided() {
        try(var factory=Validation.buildDefaultValidatorFactory()) {
            var validator=factory.getValidator();
            assertTrue(validator.validate(request(null,2,2)).isEmpty());
            assertTrue(validator.validate(request("",2,2)).isEmpty());
            assertTrue(validator.validate(request("800001",2,2)).isEmpty());
            assertFalse(validator.validate(request("80001",2,2)).isEmpty());
        }
    }

    @Test
    void occupiedBedsCannotExceedTotalBeds() {
        try(var factory=Validation.buildDefaultValidatorFactory()) {
            assertFalse(factory.getValidator().validate(request("",2,3)).isEmpty());
        }
    }

    private HostelCreateRequest request(String pinCode,int totalBeds,int occupiedBeds) {
        var room=new HostelCreateRequest.RoomType(
            "Double Sharing",700000L,1,totalBeds,occupiedBeds,
            "NON_AC","COMMON",false,""
        );
        return new HostelCreateRequest(
            "Test Hostel","HOSTEL","BOYS","",
            "Patna","Boring Road","",pinCode,null,null,false,
            "","", "",0L,0L,"","","",List.of(room),List.of()
        );
    }
}
