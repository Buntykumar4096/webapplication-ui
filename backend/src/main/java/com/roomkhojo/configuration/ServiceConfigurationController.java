package com.roomkhojo.configuration;

import java.util.Map;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/admin/config")
public class ServiceConfigurationController {
    private final ServiceConfigurationService service;

    public ServiceConfigurationController(ServiceConfigurationService service) {
        this.service = service;
    }

    public record PublishService(
        @NotBlank String status,
        @Min(0) long pricePaise,
        @NotNull Long locationId,
        @Min(1) Integer durationDays,
        @Size(max = 1000) String reason
    ) {}

    @GetMapping
    public Map<String, Object> view(Authentication authentication) {
        return service.view(Long.parseLong(authentication.getName()));
    }

    @PostMapping("/services/{stableId}/publish")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void publish(Authentication authentication, @PathVariable String stableId,
                        @Valid @RequestBody PublishService body) {
        service.publishService(
            Long.parseLong(authentication.getName()),
            stableId,
            body.locationId(),
            body.status(),
            body.pricePaise(),
            body.durationDays(),
            body.reason()
        );
    }
}
