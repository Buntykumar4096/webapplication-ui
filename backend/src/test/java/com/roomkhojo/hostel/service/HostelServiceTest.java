package com.roomkhojo.hostel.service;

import static org.junit.jupiter.api.Assertions.assertNull;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.util.List;

import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.jdbc.core.namedparam.MapSqlParameterSource;

import com.roomkhojo.hostel.dto.HostelCreateRequest;
import com.roomkhojo.hostel.repository.HostelRepository;

class HostelServiceTest {
    @Test
    void blankOptionalPinCodeIsStoredAsNull() {
        HostelRepository repository = mock(HostelRepository.class);
        when(repository.create(anyLong(), any(MapSqlParameterSource.class))).thenReturn(1L);
        var service = new HostelService(repository);

        service.create(7L, request(""));

        ArgumentCaptor<MapSqlParameterSource> parameters =
            ArgumentCaptor.forClass(MapSqlParameterSource.class);
        verify(repository).create(eq(7L), parameters.capture());
        assertNull(parameters.getValue().getValue("pinCode"));
    }

    private HostelCreateRequest request(String pinCode) {
        var room = new HostelCreateRequest.RoomType(
            "Double Sharing", 700000L, 1, 2, 0, "NON_AC", "COMMON", false, ""
        );
        return new HostelCreateRequest(
            "Test Hostel", "HOSTEL", "BOYS", "", "Patna", "Boring Road", "",
            pinCode, null, null, false, "", null, null, 0L, 0L,
            "", "", "", List.of(room), List.of()
        );
    }
}
