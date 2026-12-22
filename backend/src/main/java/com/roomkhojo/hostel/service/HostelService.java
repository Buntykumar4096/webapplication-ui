package com.roomkhojo.hostel.service;

import java.sql.Time;
import java.time.LocalTime;
import java.util.List;
import java.util.Map;

import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.namedparam.MapSqlParameterSource;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import com.roomkhojo.hostel.dto.HostelCreateRequest;
import com.roomkhojo.hostel.repository.HostelRepository;

@Service
public class HostelService {
    private final HostelRepository repository;

    public HostelService(HostelRepository repository) {
        this.repository = repository;
    }

    @Transactional
    public Map<String, Long> create(long ownerId, HostelCreateRequest request) {
        long minimumRent = request.roomTypes().stream()
            .mapToLong(HostelCreateRequest.RoomType::monthlyRentPaise).min().orElseThrow();
        var parameters = new MapSqlParameterSource()
            .addValue("ownerId", ownerId).addValue("title", request.name().trim())
            .addValue("category", request.category()).addValue("city", request.city().trim())
            .addValue("locality", request.locality().trim()).addValue("rent", minimumRent)
            .addValue("description", request.description() == null ? "" : request.description().trim())
            .addValue("latitude", request.latitude()).addValue("longitude", request.longitude())
            .addValue("address", request.address() == null ? null : request.address().trim())
            .addValue("pinCode", request.pinCode() == null || request.pinCode().isBlank()
                ? null : request.pinCode().trim())
            .addValue("locationShared", request.locationShared())
            .addValue("listingKind", request.listingKind()).addValue("hostelCategory", request.category())
            .addValue("rules", request.rules() == null ? "" : request.rules().trim())
            .addValue("entryTime", parseTime(request.entryTime())).addValue("exitTime", parseTime(request.exitTime()))
            .addValue("securityDeposit", request.securityDepositPaise())
            .addValue("admissionFee", request.admissionFeePaise())
            .addValue("nearbyColleges", request.nearbyColleges() == null ? "" : request.nearbyColleges().trim())
            .addValue("nearbyCoaching", request.nearbyCoaching() == null ? "" : request.nearbyCoaching().trim())
            .addValue("nearbyLandmarks", request.nearbyLandmarks() == null ? "" : request.nearbyLandmarks().trim());
        long propertyId = repository.create(ownerId, parameters);
        request.roomTypes().forEach(room -> repository.addRoom(propertyId, ownerId, room));
        repository.addFacilities(propertyId, request.facilities());
        repository.addOwnerRole(ownerId);
        return Map.of("id", propertyId);
    }

    @Transactional(readOnly=true)
    public List<Map<String, Object>> mine(long ownerId) {
        return repository.mine(ownerId);
    }

    @Transactional
    public void updateOccupiedBeds(long ownerId, long propertyId, long roomTypeId, int occupiedBeds) {
        try {
            if (repository.updateOccupiedBeds(ownerId, propertyId, roomTypeId, occupiedBeds) == 0) {
                throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Room type not found");
            }
        } catch (IllegalArgumentException ex) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, ex.getMessage());
        }
    }

    private Time parseTime(String value) {
        if (value == null || value.isBlank()) return null;
        try {
            return Time.valueOf(LocalTime.parse(value));
        } catch (RuntimeException ex) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Use HH:mm time format");
        }
    }
}
