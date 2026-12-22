package com.roomkhojo.hostel.controller;

import java.util.List;
import java.util.Map;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.Positive;

import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import com.roomkhojo.hostel.dto.HostelCreateRequest;
import com.roomkhojo.hostel.service.HostelService;

@RestController
@RequestMapping("/api/v1")
public class HostelController {
    private final HostelService service;

    public HostelController(HostelService service) {
        this.service = service;
    }

    public record OccupiedBeds(@Min(0) @Max(100000) int occupiedBeds) {}

    @PostMapping("/owner/hostels")
    @ResponseStatus(HttpStatus.CREATED)
    public Map<String, Long> create(Authentication authentication, @Valid @RequestBody HostelCreateRequest request) {
        return service.create(Long.parseLong(authentication.getName()), request);
    }

    @GetMapping("/owner/hostels")
    public List<Map<String, Object>> mine(Authentication authentication) {
        return service.mine(Long.parseLong(authentication.getName()));
    }

    @PutMapping("/owner/hostels/{propertyId}/rooms/{roomTypeId}/beds")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void updateBeds(Authentication authentication, @PathVariable @Positive long propertyId,
                           @PathVariable @Positive long roomTypeId, @Valid @RequestBody OccupiedBeds body) {
        service.updateOccupiedBeds(Long.parseLong(authentication.getName()), propertyId, roomTypeId, body.occupiedBeds());
    }
}
