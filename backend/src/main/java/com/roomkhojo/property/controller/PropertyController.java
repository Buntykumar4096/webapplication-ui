package com.roomkhojo.property.controller;

import java.util.List;

import jakarta.validation.Valid;

import org.springframework.http.CacheControl;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RequestPart;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

import com.roomkhojo.property.dto.request.PropertyCreateRequest;
import com.roomkhojo.property.dto.request.PropertySearchRequest;
import com.roomkhojo.property.dto.response.ContactResponse;
import com.roomkhojo.property.dto.response.PropertyCreatedResponse;
import com.roomkhojo.property.dto.response.PropertyResponse;
import com.roomkhojo.property.service.PropertyService;

@RestController
@RequestMapping("/api/v1")
public class PropertyController {

    private final PropertyService service;
    private final com.roomkhojo.property.service.AvailabilityService availability;

    public PropertyController(PropertyService service,com.roomkhojo.property.service.AvailabilityService availability) {
        this.availability=availability;
        this.service = service;
    }

    @PostMapping(value = "/owner/properties", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @ResponseStatus(HttpStatus.CREATED)
    public PropertyCreatedResponse create(Authentication authentication,
            @Valid @RequestPart("property") PropertyCreateRequest request,
            @RequestPart("images") List<MultipartFile> images) {
        return service.create(userId(authentication), request, images);
    }

    @GetMapping("/properties")
    public List<PropertyResponse> search(Authentication authentication, @RequestParam(required = false) String location,
            @RequestParam(required = false) Long maxRentPaise, @RequestParam(required = false) String type,
            @RequestParam(required = false) Double lat, @RequestParam(required = false) Double lon,
            @RequestParam(defaultValue = "0") double radiusKm, @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "24") int size, @RequestParam(defaultValue="ALL") String availability,
            @RequestParam(required=false) @org.springframework.format.annotation.DateTimeFormat(iso=org.springframework.format.annotation.DateTimeFormat.ISO.DATE) java.time.LocalDate moveInDate, @RequestParam(required=false) String tenant) {
        var rooms = service.search(new PropertySearchRequest(location, maxRentPaise, type, lat, lon, radiusKm, page, size,availability,moveInDate,tenant));
        return authentication == null ? rooms.stream().map(PropertyResponse::preview).toList() : rooms;
    }

    @GetMapping("/properties/{id}")
    public ResponseEntity<PropertyResponse> detail(@PathVariable long id) {
        return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(service.detail(id));
    }

    @GetMapping("/properties/{id}/photos")
    public List<String> photos(@PathVariable long id, Authentication authentication) {
        return service.photos(id, authentication == null ? null : userId(authentication));
    }

    @GetMapping("/owner/properties")
    public List<PropertyResponse> mine(Authentication authentication) {
        return service.mine(userId(authentication));
    }

    @GetMapping("/owner/properties/{id}")
    public PropertyService.EditableRoom editable(Authentication authentication, @PathVariable long id) {
        return service.editable(userId(authentication), id);
    }

    @PutMapping(value = "/owner/properties/{id}", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void update(Authentication authentication, @PathVariable long id,
            @Valid @RequestPart("property") PropertyCreateRequest request,
            @RequestPart("retainedPhotoIds") List<Long> retained,
            @RequestPart(value = "images", required = false) List<MultipartFile> photos) {
        service.updateOwned(userId(authentication), id, request, retained, photos);
    }

    @PutMapping("/owner/properties/{id}/availability")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void availability(Authentication authentication, @PathVariable long id,
            @Valid @RequestBody AvailabilityUpdateRequest request) {
        if(request.availability()!=null) availability.update(userId(authentication),id,request.availability());
        else if(request.available()!=null) service.setAvailability(userId(authentication), id, request.available());
        else throw new org.springframework.web.server.ResponseStatusException(HttpStatus.BAD_REQUEST,"Choose availability");
    }

    @DeleteMapping("/owner/properties/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void remove(Authentication authentication, @PathVariable long id) {
        service.removeOwned(userId(authentication), id);
    }

    public record AvailabilityUpdateRequest(Boolean available, @Valid com.roomkhojo.property.dto.request.AvailabilityRequest availability) { }

    @GetMapping("/properties/images/{id}")
    public ResponseEntity<byte[]> image(@PathVariable long id, Authentication authentication) {
        return ResponseEntity.ok().contentType(MediaType.IMAGE_JPEG)
                .cacheControl(CacheControl.noStore()).body(service.image(id, authentication == null ? null : userId(authentication)));
    }

    @GetMapping("/contact/{id}")
    public ContactResponse contact(@PathVariable long id) {
        return service.contact(id);
    }

    @GetMapping("/tenant/saved-room-details")
    public List<PropertyResponse> savedDetails(Authentication authentication) {
        return service.savedDetails(userId(authentication));
    }

    @GetMapping("/tenant/saved-properties")
    public List<Long> saved(Authentication authentication) {
        return service.saved(userId(authentication));
    }

    @PutMapping("/tenant/saved-properties/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void save(Authentication authentication, @PathVariable long id) {
        service.save(userId(authentication), id);
    }

    @DeleteMapping("/tenant/saved-properties/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void unsave(Authentication authentication, @PathVariable long id) {
        service.unsave(userId(authentication), id);
    }

    private long userId(Authentication authentication) {
        return Long.parseLong(authentication.getName());
    }
}
