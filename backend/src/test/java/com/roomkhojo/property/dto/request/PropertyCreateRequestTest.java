package com.roomkhojo.property.dto.request;

import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.math.BigDecimal;

import jakarta.validation.Validation;

import org.junit.jupiter.api.Test;

class PropertyCreateRequestTest {

    @Test
    void manualAddressDoesNotRequireCoordinatesButPartialCoordinatesAreRejected() {
        try (var factory = Validation.buildDefaultValidatorFactory()) {
            var validator = factory.getValidator();
            assertTrue(validator.validate(request(null, null)).isEmpty());
            assertFalse(validator.validate(request(BigDecimal.ONE, null)).isEmpty());
            assertFalse(validator.validate(request(null, BigDecimal.ONE)).isEmpty());
            assertTrue(validator.validate(request(BigDecimal.ONE, BigDecimal.ONE)).isEmpty());
        }
    }

    private PropertyCreateRequest request(BigDecimal latitude, BigDecimal longitude) {
        return new PropertyCreateRequest("Room", "Single Room", "Jamui", "Simaria", 650000L,
                "", latitude, longitude, "9000000000", false, null, null);
    }
}
