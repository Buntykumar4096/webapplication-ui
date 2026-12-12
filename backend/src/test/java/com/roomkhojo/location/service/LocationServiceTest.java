package com.roomkhojo.location.service;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;

import com.fasterxml.jackson.databind.ObjectMapper;

import org.junit.jupiter.api.Test;
import org.springframework.web.server.ResponseStatusException;

class LocationServiceTest {

    private final ObjectMapper json = new ObjectMapper();

    @Test
    void readsCityAndLocality() throws Exception {
        var result = LocationService.parse(json.readTree("""
                {"display_name":"Simaria, Jamui, Bihar", "address":{"state_district":"Jamui", "village":"Simaria"}}
                """));
        assertEquals("Jamui", result.city());
        assertEquals("Simaria", result.locality());
    }

    @Test
    void cityAddressUsesSuburb() throws Exception {
        var result = LocationService.parse(json.readTree("""
                {"address":{"city":"Patna", "suburb":"Kankarbagh", "road":"Main Road"}}
                """));
        assertEquals("Patna", result.city());
        assertEquals("Kankarbagh", result.locality());
    }

    @Test
    void doesNotInventAnAddressWhenNoDataIsAvailable() throws Exception {
        var body = json.readTree("{\"address\":{\"country\":\"India\"}}");
        assertThrows(ResponseStatusException.class, () -> LocationService.parse(body));
    }
}
