package com.roomkhojo.property.service;

import java.io.IOException;
import java.nio.file.NoSuchFileException;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.util.HexFormat;
import java.util.List;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.server.ResponseStatusException;

import com.roomkhojo.common.storage.PhotoStorage;
import com.roomkhojo.common.audit.AuditRepository;
import com.roomkhojo.property.dto.request.PropertyCreateRequest;
import com.roomkhojo.property.dto.request.PropertySearchRequest;
import com.roomkhojo.property.dto.response.ContactResponse;
import com.roomkhojo.property.dto.response.PropertyCreatedResponse;
import com.roomkhojo.property.dto.response.PropertyResponse;
import com.roomkhojo.property.repository.PropertyRepository;

@Service
public class PropertyService {

    private final PropertyRepository repository;
    private final ImageService images;
    private final PhotoStorage files;
    private final AuditRepository audit;
    private final AvailabilityService availability;

    public PropertyService(PropertyRepository repository, ImageService images, PhotoStorage files, AuditRepository audit, AvailabilityService availability) {
        this.repository = repository;
        this.images = images;
        this.files = files;
        this.audit = audit;
        this.availability = availability;
    }

    @Transactional
    public PropertyCreatedResponse create(long ownerId, PropertyCreateRequest request, List<MultipartFile> photos) {
        List<byte[]> clean = images.sanitize(photos);
        if(request.availability()!=null) availability.validate(request.availability(),null);
        long id = repository.create(ownerId, request);
        if(request.availability()!=null) availability.update(ownerId,id,request.availability());
        for (int i = 0; i < clean.size(); i++) {
            try {
                byte[] photo = clean.get(i);
                repository.addImage(id, files.store(photo), i, ownerId, photo.length, photoHash(photo));
            } catch (IOException ex) {
                throw new IllegalStateException("Failed to save property photo", ex);
            }
        }
        repository.addOwnerRole(ownerId);
        audit.record(ownerId, "PROPERTY_CREATED", "properties", id, "Room listing created");
        return new PropertyCreatedResponse(id);
    }

    @Transactional(readOnly = true)
    public List<PropertyResponse> search(PropertySearchRequest request) {
        validateSearch(request);
        if (request.lat() == null && (request.location() == null || request.location().isBlank())) {
            return List.of();
        }
        return repository.search(request);
    }

    @Transactional(readOnly = true)
    public PropertyResponse detail(long id) {
        return repository.findPublished(id).orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND));
    }

    @Transactional(readOnly = true)
    public List<String> photos(long id, Long userId) {
        return repository.findPhotoUrls(id, userId);
    }

    @Transactional(readOnly = true)
    public List<PropertyResponse> mine(long ownerId) {
        return repository.findByOwner(ownerId);
    }

    public record EditablePhoto(long id, String url) { }
    public record EditableRoom(PropertyCreateRequest property, List<EditablePhoto> photos) { }

    @Transactional(readOnly = true)
    public EditableRoom editable(long ownerId, long id) {
        var fields = repository.findOwnedFields(ownerId, id).orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND));
        return new EditableRoom(fields, repository.activeImageIds(id).stream()
                .map(imageId -> new EditablePhoto(imageId, "/api/v1/properties/images/" + imageId)).toList());
    }

    @Transactional
    public void updateOwned(long ownerId, long id, PropertyCreateRequest request, List<Long> retained, List<MultipartFile> photos) {
        if (!repository.lockOwned(ownerId, id)) throw new ResponseStatusException(HttpStatus.NOT_FOUND);
        int added = photos == null ? 0 : photos.size();
        if (retained == null || retained.size() + added < 1 || retained.size() + added > 8
                || retained.stream().distinct().count() != retained.size()
                || !repository.activeImageIds(id).containsAll(retained)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Keep between 1 and 8 room photos");
        }
        var clean = added == 0 ? List.<byte[]>of() : images.sanitize(photos);
        repository.updateOwned(ownerId, id, request);
        if(request.availability()!=null) availability.update(ownerId,id,request.availability());
        repository.retainImages(id, retained);
        for (int index = 0; index < clean.size(); index++) {
            byte[] photo = clean.get(index);
            try {
                repository.addImage(id, files.store(photo), retained.size() + index, ownerId, photo.length, photoHash(photo));
            } catch (IOException ex) { throw new IllegalStateException("Failed to save property photo", ex); }
        }
        audit.record(ownerId, "PROPERTY_UPDATED", "properties", id, "Owner updated room details and photos");
    }

    @Transactional
    public void setAvailability(long ownerId, long id, boolean available) {
        availability.update(ownerId,id,new com.roomkhojo.property.dto.request.AvailabilityRequest(available?"AVAILABLE_NOW":"OCCUPIED",null,true,false,false,""));
    }

    @Transactional
    public void removeOwned(long ownerId, long id) {
        availability.cancelForRemoval(ownerId,id);
        if (repository.removeOwned(ownerId, id) == 0) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Room not found in your listings");
        }
        audit.record(ownerId, "PROPERTY_DELETED", "properties", id, "Owner removed listing");
    }

    @Transactional(readOnly = true)
    public byte[] image(long id, Long userId) {
        String key = repository.findImageKey(id, userId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND));
        try {
            return files.read(key);
        } catch (NoSuchFileException ex) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND);
        } catch (IOException ex) {
            throw new IllegalStateException("Failed to read property photo", ex);
        }
    }

    @Transactional(readOnly = true)
    public ContactResponse contact(long id) {
        throw new ResponseStatusException(HttpStatus.NOT_FOUND,"Phone numbers are private. Use in-app messaging.");
    }

    @Transactional(readOnly = true)
    public List<PropertyResponse> savedDetails(long userId) {
        return repository.findSavedDetails(userId);
    }

    @Transactional(readOnly = true)
    public List<Long> saved(long userId) {
        return repository.findSavedIds(userId);
    }

    @Transactional
    public void save(long userId, long propertyId) {
        int inserted = repository.save(userId, propertyId);
        if (inserted == 0 && !repository.isSaved(userId, propertyId)) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND);
        }
        if (inserted > 0) {
            audit.record(userId, "PROPERTY_SAVED", "properties", propertyId, "Room saved");
        }
    }

    @Transactional
    public void unsave(long userId, long propertyId) {
        repository.unsave(userId, propertyId);
        audit.record(userId, "PROPERTY_UNSAVED", "properties", propertyId, "Room removed from saved rooms");
    }

    private String photoHash(byte[] photo) {
        try {
            return HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(photo));
        } catch (NoSuchAlgorithmException ex) {
            throw new IllegalStateException("SHA-256 is unavailable", ex);
        }
    }

    private void validateSearch(PropertySearchRequest request) {
        String filter=request.availability()==null?"ALL":request.availability();
        if(!java.util.Set.of("ALL","NOW","DAYS_7","DAYS_15","DAYS_30","DATE","UPCOMING").contains(filter)||("DATE".equals(filter)&&request.moveInDate()==null)||(request.moveInDate()!=null&&(request.moveInDate().isBefore(com.roomkhojo.property.dto.response.AvailabilityResponse.today())||request.moveInDate().isAfter(com.roomkhojo.property.dto.response.AvailabilityResponse.today().plusYears(2)))))throw new ResponseStatusException(HttpStatus.BAD_REQUEST,"Choose a valid availability filter and move-in date");
        if(request.tenant()!=null && !java.util.Set.of("","BOYS","GIRLS","FAMILY","ANYONE").contains(request.tenant())) throw new ResponseStatusException(HttpStatus.BAD_REQUEST,"Choose a valid tenant preference");
        Double lat = request.lat();
        Double lon = request.lon();
        boolean invalidCoordinates = (lat == null) != (lon == null)
                || (lat != null && (!Double.isFinite(lat) || !Double.isFinite(lon)
                || lat < -90 || lat > 90 || lon < -180 || lon > 180));
        if ((request.radiusKm() > 0 && lat == null) || (request.location() != null && request.location().length() > 300) || invalidCoordinates || !Double.isFinite(request.radiusKm()) || request.radiusKm() < 0
                || request.radiusKm() > 20 || request.page() < 0 || request.page() > 100
                || request.size() < 1 || request.size() > 100
                || (request.maxRentPaise() != null && request.maxRentPaise() < 0)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Invalid search parameters");
        }
    }
}
