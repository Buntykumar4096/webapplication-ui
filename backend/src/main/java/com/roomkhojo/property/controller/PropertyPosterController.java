package com.roomkhojo.property.controller;

import java.util.Map;
import org.springframework.http.HttpStatus;
import org.springframework.http.CacheControl;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;
import com.roomkhojo.property.dto.response.PropertyResponse;
import com.roomkhojo.property.service.PropertyPosterService;

@RestController
@RequestMapping("/api/v1")
public class PropertyPosterController {
    private final PropertyPosterService service;
    public PropertyPosterController(PropertyPosterService service){this.service=service;}
    @GetMapping("/owner/properties/{id}/poster")
    public ResponseEntity<PropertyResponse> poster(Authentication auth,@PathVariable long id) {
        return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(service.poster(Long.parseLong(auth.getName()),id));
    }
    @GetMapping("/owner/properties/{id}/qr-stats")
    public Map<String,Long> stats(Authentication auth,@PathVariable long id){return service.stats(Long.parseLong(auth.getName()),id);}
    @PostMapping("/properties/{id}/qr-visit")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void visit(@PathVariable long id){service.visit(id);}
}
