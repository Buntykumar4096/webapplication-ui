package com.roomkhojo.auth.controller;

import jakarta.servlet.http.Cookie;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import jakarta.validation.Valid;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseCookie;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import com.roomkhojo.auth.dto.request.LoginRequest;
import com.roomkhojo.auth.dto.request.RegisterRequest;
import com.roomkhojo.auth.dto.response.AuthenticatedUserResponse;
import com.roomkhojo.auth.dto.response.AuthenticationTokenResponse;
import com.roomkhojo.auth.dto.response.RegisterResponse;
import com.roomkhojo.auth.service.AuthService;
import com.roomkhojo.auth.service.AuthService.SessionTokens;

@RestController
@RequestMapping("/api/v1/auth")
public class AuthController {

    private final AuthService service;
    private final boolean secure;
    private final com.roomkhojo.auth.service.IdentityService identity;
    private final com.roomkhojo.auth.service.AuthLimits limits;

    public AuthController(AuthService service, com.roomkhojo.auth.service.IdentityService identity, com.roomkhojo.auth.service.AuthLimits limits, @Value("${app.cookie-secure}") boolean secure) {
        this.service = service;
        this.identity = identity; this.limits=limits;
        this.secure = secure;
    }

    @PostMapping("/register")
    @ResponseStatus(HttpStatus.CREATED)
    public java.util.Map<String,Object> register(@Valid @RequestBody RegisterRequest request,HttpServletRequest http) {
        return identity.register(request.name(),request.email(),request.password(),request.mobile(),http.getRemoteAddr());
    }

    @PostMapping("/login")
    public AuthenticationTokenResponse login(@Valid @RequestBody LoginRequest request, HttpServletResponse response,HttpServletRequest http) {
        limits.check("password-ip:"+http.getRemoteAddr(),60,900);limits.check("password-email:"+com.roomkhojo.auth.service.IdentityService.email(request.email()),10,900);
        return sessionResponse(service.login(request), response);
    }

    @PostMapping("/refresh")
    public AuthenticationTokenResponse refresh(HttpServletRequest request, HttpServletResponse response) {
        return sessionResponse(service.refresh(refreshCookie(request)), response);
    }

    @PostMapping("/logout")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void logout(HttpServletRequest request, HttpServletResponse response) {
        service.logout(refreshCookie(request));
        setCookie(response, "", 0);
    }

    @GetMapping("/me")
    public AuthenticatedUserResponse me(Authentication authentication) {
        return service.me(Long.parseLong(authentication.getName()));
    }

    private AuthenticationTokenResponse sessionResponse(SessionTokens session, HttpServletResponse response) {
        setCookie(response, session.refreshToken(), AuthService.REFRESH_MAX_AGE_SECONDS);
        return new AuthenticationTokenResponse(session.accessToken(), session.user());
    }

    private void setCookie(HttpServletResponse response, String value, long maxAge) {
        response.addHeader("Set-Cookie", ResponseCookie.from("rk_refresh", value).httpOnly(true).secure(secure)
                .sameSite("Lax").path("/api/v1/auth").maxAge(maxAge).build().toString());
    }

    private String refreshCookie(HttpServletRequest request) {
        if (request.getCookies() != null) {
            for (Cookie cookie : request.getCookies()) {
                if ("rk_refresh".equals(cookie.getName())) {
                    return cookie.getValue();
                }
            }
        }
        return null;
    }
}
