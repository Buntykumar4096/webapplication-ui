package com.roomkhojo.auth.service;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.inOrder;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.util.Optional;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.web.server.ResponseStatusException;

import com.roomkhojo.auth.dto.request.LoginRequest;
import com.roomkhojo.auth.repository.AuthRepository;
import com.roomkhojo.auth.repository.AuthRepository.UserRow;

@ExtendWith(MockitoExtension.class)
class AuthServiceTest {

    @Mock private AuthRepository repository;
    @Mock private PasswordEncoder passwords;
    @Mock private TokenService tokens;

    @Mock private com.roomkhojo.common.audit.AuditRepository audit;

    private AuthService service;

    @BeforeEach
    void setUp() {
        service = new AuthService(repository, passwords, tokens, audit);
    }

    @Test
    void rotatesRefreshTokenAfterLockingAndDeletingPreviousToken() {
        when(tokens.hash("previous")).thenReturn("previous-hash");
        when(repository.lockRefreshUser("previous-hash")).thenReturn(Optional.of(12L));
        when(tokens.newRefreshToken()).thenReturn("replacement");
        when(tokens.hash("replacement")).thenReturn("replacement-hash");
        when(tokens.accessToken(12L,0L)).thenReturn("access");

        AuthService.SessionTokens session = service.refresh("previous");

        assertEquals("replacement", session.refreshToken());
        assertEquals("access", session.accessToken());
        var order = inOrder(repository);
        order.verify(repository).lockRefreshUser("previous-hash");
        order.verify(repository).deleteRefreshToken("previous-hash");
        order.verify(repository).createRefreshToken(eq(12L), eq("replacement-hash"), any());
    }

    @Test
    void rejectsExpiredOrReusedRefreshTokenWithoutIssuingNewSession() {
        when(tokens.hash("expired")).thenReturn("hash");
        when(repository.lockRefreshUser("hash")).thenReturn(Optional.empty());

        ResponseStatusException error = assertThrows(ResponseStatusException.class, () -> service.refresh("expired"));

        assertEquals(HttpStatus.UNAUTHORIZED, error.getStatusCode());
        verify(tokens, never()).newRefreshToken();
    }

    @Test
    void inactiveUserCannotLoginEvenWithCorrectPassword() {
        when(repository.findByEmail("owner@example.invalid")).thenReturn(Optional.of(
                new UserRow(12L, "Owner", "owner@example.invalid", "hash", "SUSPENDED")));

        ResponseStatusException error = assertThrows(ResponseStatusException.class,
                () -> service.login(new LoginRequest("Owner@Example.invalid", "password")));

        assertEquals(HttpStatus.UNAUTHORIZED, error.getStatusCode());
        verify(tokens, never()).newRefreshToken();
    }

    @Test
    void loginReturnsSafeProfileWithoutAnotherUserLookup() throws Exception {
        when(repository.findByEmail("owner@example.invalid")).thenReturn(Optional.of(
                new UserRow(12L, "Owner", "owner@example.invalid", "private-password-hash", "ACTIVE")));
        when(passwords.matches("test-password", "private-password-hash")).thenReturn(true);
        when(repository.profile(any())).thenReturn(new com.roomkhojo.auth.dto.response.AuthenticatedUserResponse(12L,"Owner","owner@example.invalid",java.util.List.of("TENANT")));
        when(tokens.newRefreshToken()).thenReturn("private-refresh-token");
        when(tokens.hash("private-refresh-token")).thenReturn("hash");
        when(tokens.accessToken(12L,0L)).thenReturn("access");
        var session = service.login(new LoginRequest("Owner@Example.invalid", "test-password"));
        assertEquals("Owner", session.user().name());
        assertEquals(java.util.List.of("TENANT"), session.user().roles());
        verify(repository, never()).findById(12L);
        var body = new com.roomkhojo.auth.dto.response.AuthenticationTokenResponse(session.accessToken(), session.user());
        String json = new com.fasterxml.jackson.databind.ObjectMapper().writeValueAsString(body);
        org.junit.jupiter.api.Assertions.assertFalse(json.contains("private-password-hash"));
        org.junit.jupiter.api.Assertions.assertFalse(json.contains("private-refresh-token"));
    }

    @Test
    void logoutRevokesOnlyProvidedRefreshToken() {
        when(tokens.hash("session")).thenReturn("session-hash");

        service.logout("session");

        verify(repository).deleteRefreshToken("session-hash");
    }
}
