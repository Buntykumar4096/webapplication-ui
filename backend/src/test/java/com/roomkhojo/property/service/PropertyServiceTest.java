package com.roomkhojo.property.service;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.Mockito.verifyNoInteractions;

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

    @org.junit.jupiter.api.Test
    void emptyLocationNeverListsAllRooms() {
        PropertyService service = new PropertyService(repository, images, files, audit);
        assertEquals(List.of(), service.search(new PropertySearchRequest(" ", 500000L, null, null, null, 5, 0, 24)));
        verifyNoInteractions(repository);
    }

    @Mock private PropertyRepository repository;
    @Mock private ImageService images;
    @Mock private FileStorage files;
    @Mock private com.roomkhojo.common.audit.AuditRepository audit;

    @ParameterizedTest
    @MethodSource("invalidSearches")
    void rejectsInvalidSearchBeforeCallingRepository(PropertySearchRequest request) {
        PropertyService service = new PropertyService(repository, images, files, audit);

        ResponseStatusException error = assertThrows(ResponseStatusException.class, () -> service.search(request));

        assertEquals(HttpStatus.BAD_REQUEST, error.getStatusCode());
        verifyNoInteractions(repository);
    }

    private static Stream<PropertySearchRequest> invalidSearches() {
        return List.of(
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
