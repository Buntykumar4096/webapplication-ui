package com.roomkhojo.property.service;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;
import static org.mockito.Mockito.verify;

import java.util.List;
import java.util.stream.Stream;

import org.junit.jupiter.api.extension.ExtendWith;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.MethodSource;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import com.roomkhojo.common.storage.FileStorage;
import com.roomkhojo.property.dto.request.PropertySearchRequest;
import com.roomkhojo.property.repository.PropertyRepository;

@ExtendWith(MockitoExtension.class)
class PropertyServiceTest {
    @Mock AvailabilityService availability;

    @org.junit.jupiter.api.Test
    void editingRequiresOwnerAndRejectsAnotherRoomsPhotos() {
        PropertyService service = new PropertyService(repository, images, files, audit, availability);
        assertThrows(ResponseStatusException.class, () -> service.updateOwned(10L, 20L, null, List.of(5L), List.of()));
        when(repository.lockOwned(10L, 20L)).thenReturn(true);
        when(repository.activeImageIds(20L)).thenReturn(List.of(7L));
        assertThrows(ResponseStatusException.class, () -> service.updateOwned(10L, 20L, null, List.of(5L), List.of()));
        assertThrows(ResponseStatusException.class, () -> service.updateOwned(10L, 20L, null, List.of(), List.of()));
        verifyNoInteractions(images, files, audit);
    }

    @org.junit.jupiter.api.Test
    void ownerCannotChangeOrDeleteAnotherOwnersRoom() {
        PropertyService service = new PropertyService(repository, images, files, audit, availability);
        org.mockito.Mockito.doThrow(new ResponseStatusException(HttpStatus.NOT_FOUND)).when(availability).update(org.mockito.ArgumentMatchers.eq(10L),org.mockito.ArgumentMatchers.eq(20L),org.mockito.ArgumentMatchers.any());
        assertThrows(ResponseStatusException.class, () -> service.setAvailability(10L, 20L, false));
        assertThrows(ResponseStatusException.class, () -> service.removeOwned(10L, 20L));
        verify(availability).update(org.mockito.ArgumentMatchers.eq(10L),org.mockito.ArgumentMatchers.eq(20L),org.mockito.ArgumentMatchers.any());
        verify(repository).removeOwned(10L, 20L);
        verifyNoInteractions(audit);
    }

    @org.junit.jupiter.api.Test
    void ownerCanBookRestoreAndDeleteWithAudit() {
        PropertyService service = new PropertyService(repository, images, files, audit, availability);
        when(repository.removeOwned(10L, 20L)).thenReturn(1);
        service.setAvailability(10L, 20L, false);
        service.setAvailability(10L, 20L, true);
        service.removeOwned(10L, 20L);
        verify(availability,org.mockito.Mockito.times(2)).update(org.mockito.ArgumentMatchers.eq(10L),org.mockito.ArgumentMatchers.eq(20L),org.mockito.ArgumentMatchers.any());
        verify(audit).record(10L, "PROPERTY_DELETED", "properties", 20L, "Owner removed listing");
    }

    @org.junit.jupiter.api.Test
    void emptyLocationNeverListsAllRooms() {
        PropertyService service = new PropertyService(repository, images, files, audit, availability);
        assertEquals(List.of(), service.search(new PropertySearchRequest(" ", 500000L, null, null, null, 0, 0, 24)));
        verifyNoInteractions(repository);
    }

    @Mock private PropertyRepository repository;
    @Mock private ImageService images;
    @Mock private FileStorage files;
    @Mock private com.roomkhojo.common.audit.AuditRepository audit;

    @ParameterizedTest
    @MethodSource("invalidSearches")
    void rejectsInvalidSearchBeforeCallingRepository(PropertySearchRequest request) {
        PropertyService service = new PropertyService(repository, images, files, audit, availability);

        ResponseStatusException error = assertThrows(ResponseStatusException.class, () -> service.search(request));

        assertEquals(HttpStatus.BAD_REQUEST, error.getStatusCode());
        verifyNoInteractions(repository);
    }

    private static Stream<PropertySearchRequest> invalidSearches() {
        return List.of(
                new PropertySearchRequest("Patna", null, null, null, null, 5, 0, 24),
                new PropertySearchRequest("Patna", null, null, null, null, -1, 0, 24),
                new PropertySearchRequest("Patna", null, null, null, null, 0, 101, 24),
                new PropertySearchRequest("x".repeat(301), null, null, null, null, 0, 0, 24),
                new PropertySearchRequest(null, null, null, 25.0, null, 5, 0, 24),
                new PropertySearchRequest(null, null, null, null, 85.0, 5, 0, 24),
                new PropertySearchRequest(null, null, null, Double.NaN, 85.0, 5, 0, 24),
                new PropertySearchRequest(null, null, null, 91.0, 85.0, 5, 0, 24),
                new PropertySearchRequest(null, null, null, null, null, 21, 0, 24),
                new PropertySearchRequest(null, -1L, null, null, null, 5, 0, 24),
                new PropertySearchRequest(null, null, null, null, null, 5, -1, 24),
                new PropertySearchRequest(null, null, null, null, null, 5, 0, 101)).stream();
    }
}
