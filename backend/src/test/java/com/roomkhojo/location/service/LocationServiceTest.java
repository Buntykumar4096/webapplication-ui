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
    @Test
    void manualSearchCachesResultsAndSharesReverseLookupLimit() {
        var builder=org.springframework.web.client.RestClient.builder();
        var server=org.springframework.test.web.client.MockRestServiceServer.bindTo(builder).build();
        server.expect(org.springframework.test.web.client.match.MockRestRequestMatchers.requestTo(org.hamcrest.Matchers.containsString("/search?")))
            .andExpect(org.springframework.test.web.client.match.MockRestRequestMatchers.header("User-Agent",org.hamcrest.Matchers.containsString("RoomKhojo")))
            .andRespond(org.springframework.test.web.client.response.MockRestResponseCreators.withSuccess("[{\"lat\":\"25.6\",\"lon\":\"85.1\",\"display_name\":\"Rajendra Nagar, Patna\"},{\"lat\":\"95\",\"lon\":\"85\",\"display_name\":\"Invalid\"}]",org.springframework.http.MediaType.APPLICATION_JSON));
        var service=new LocationService(builder.baseUrl("https://geocoding.example.invalid").defaultHeader("User-Agent","RoomKhojo test client").build());
        var result=service.search("Patna");assertEquals(1,result.size());assertEquals(25.6,result.get(0).latitude());
        assertEquals(result,service.search(" patna "));
        var limited=assertThrows(ResponseStatusException.class,()->service.reverse(25.6,85.1));assertEquals(429,limited.getStatusCode().value());
        assertThrows(ResponseStatusException.class,()->service.search("x"));server.verify();
    }
}
