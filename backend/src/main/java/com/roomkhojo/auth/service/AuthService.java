package com.roomkhojo.auth.service;

import java.time.Instant;
import java.util.Locale;

import org.springframework.dao.DuplicateKeyException;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import com.roomkhojo.auth.dto.request.LoginRequest;
import com.roomkhojo.auth.dto.request.RegisterRequest;
import com.roomkhojo.auth.dto.response.AuthenticatedUserResponse;
import com.roomkhojo.auth.dto.response.RegisterResponse;
import com.roomkhojo.auth.repository.AuthRepository;
import com.roomkhojo.auth.repository.AuthRepository.UserRow;
import com.roomkhojo.common.audit.AuditRepository;

@Service
public class AuthService {

    public static final long REFRESH_MAX_AGE_SECONDS = 2592000;

    private final AuthRepository repository;
    private final PasswordEncoder passwords;
    private final TokenService tokens;
    private final AuditRepository audit;

    public AuthService(AuthRepository repository, PasswordEncoder passwords, TokenService tokens, AuditRepository audit) {
        this.repository = repository;
        this.passwords = passwords;
        this.tokens = tokens;
        this.audit = audit;
    }

    @Transactional
    public RegisterResponse register(RegisterRequest request) {
        String email = request.email().trim().toLowerCase(Locale.ROOT);
        try {
            repository.createUser(request.name().trim(), email, passwords.encode(request.password()));
        } catch (DuplicateKeyException ex) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Email already registered");
        }
        UserRow user = repository.findByEmail(email).orElseThrow();
        repository.addTenantRole(user.id());
        repository.markSelfRegistered(user.id());
        audit.record(user.id(), "USER_REGISTERED", "users", user.id(), "Account created");
        return new RegisterResponse(user.id(), user.email());
    }

    @Transactional
    public SessionTokens login(LoginRequest request) {
        UserRow user = repository.findByEmail(request.email().trim().toLowerCase(Locale.ROOT))
                .orElseThrow(this::unauthorized);
        if (!passwords.matches(request.password(), user.passwordHash())) {
            throw unauthorized();
        }
        if ("BLOCKED".equals(user.status())) throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Your account is suspended. Open Suspension appeal on this page to view the reason and request a review.");
        if (!"ACTIVE".equals(user.status())) throw unauthorized();
        repository.markLogin(user.id());
        audit.record(user.id(), "USER_LOGIN", "users", user.id(), "Successful login");
        SessionTokens session = issueSession(user.id());
        return new SessionTokens(session.accessToken(), session.refreshToken(),
                new AuthenticatedUserResponse(user.id(), user.name(), user.email(), repository.findRoles(user.id())));
    }

    @Transactional
    public SessionTokens refresh(String rawToken) {
        if (rawToken == null) {
            throw unauthorized();
        }
        String hash = tokens.hash(rawToken);
        long userId = repository.lockRefreshUser(hash).orElseThrow(this::unauthorized);
        repository.deleteRefreshToken(hash);
        return issueSession(userId);
    }

    @Transactional
    public void logout(String rawToken) {
        if (rawToken != null) {
            repository.deleteRefreshToken(tokens.hash(rawToken));
        }
    }

    @Transactional(readOnly = true)
    public AuthenticatedUserResponse me(long userId) {
        UserRow user = repository.findById(userId).orElseThrow(this::unauthorized);
        if (!"ACTIVE".equals(user.status())) {
            throw unauthorized();
        }
        return new AuthenticatedUserResponse(user.id(), user.name(), user.email(), repository.findRoles(userId));
    }

    private SessionTokens issueSession(long userId) {
        String refreshToken = tokens.newRefreshToken();
        repository.createRefreshToken(userId, tokens.hash(refreshToken),
                Instant.now().plusSeconds(REFRESH_MAX_AGE_SECONDS));
        return new SessionTokens(tokens.accessToken(userId), refreshToken);
    }

    private ResponseStatusException unauthorized() {
        return new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Invalid credentials");
    }

    public record SessionTokens(String accessToken, String refreshToken, AuthenticatedUserResponse user) {
        public SessionTokens(String accessToken, String refreshToken) { this(accessToken, refreshToken, null); }
    }
}
