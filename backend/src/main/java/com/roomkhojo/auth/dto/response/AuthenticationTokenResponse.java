package com.roomkhojo.auth.dto.response;

public record AuthenticationTokenResponse(String accessToken, AuthenticatedUserResponse user) {
    public AuthenticationTokenResponse(String accessToken) { this(accessToken, null); }
    @Override public String toString(){return "Authenticated session [redacted]";}
}
