package com.roomkhojo.location.controller;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import com.roomkhojo.location.dto.response.AddressResponse;
import com.roomkhojo.location.service.LocationService;

@RestController
@RequestMapping("/api/v1/locations")
public class LocationController {

    private final LocationService service;

    public LocationController(LocationService service) {
        this.service = service;
    }

    @GetMapping("/search")
    public java.util.List<com.roomkhojo.location.dto.response.PlaceResponse> search(@RequestParam String q){return service.search(q);}

    @GetMapping("/reverse")
    public AddressResponse reverse(@RequestParam double lat, @RequestParam double lon) {
        return service.reverse(lat, lon);
    }
}
