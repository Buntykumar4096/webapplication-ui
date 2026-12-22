package com.roomkhojo.hostel.controller;

import java.util.Map;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Positive;

import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import com.roomkhojo.hostel.service.HostelPremiumService;

@RestController
@RequestMapping("/api/v1/hostel")
public class HostelPremiumController {
    private final HostelPremiumService service;

    public HostelPremiumController(HostelPremiumService service) {
        this.service=service;
    }

    public record Activate(@Positive long propertyId,@NotBlank String activationKey){}

    @GetMapping("/premium/plan")
    public Map<String,Object> plan(Authentication authentication){
        return service.plan(Long.parseLong(authentication.getName()));
    }

    @GetMapping("/premium/status/{propertyId}")
    public Map<String,Object> status(Authentication authentication,@PathVariable @Positive long propertyId){
        return service.status(Long.parseLong(authentication.getName()),propertyId);
    }

    @PostMapping("/premium/activate")
    public Map<String,Object> activate(Authentication authentication,@Valid @RequestBody Activate body){
        return service.activate(Long.parseLong(authentication.getName()),body.propertyId(),body.activationKey());
    }

    @GetMapping("/dashboard")
    public Map<String,Object> dashboard(Authentication authentication){
        return service.dashboard(Long.parseLong(authentication.getName()));
    }
}
