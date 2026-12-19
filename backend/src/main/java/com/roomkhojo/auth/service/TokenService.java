package com.roomkhojo.auth.service;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.security.SecureRandom;
import java.time.Instant;
import java.util.Base64;
import java.util.Date;
import java.util.HexFormat;

import javax.crypto.SecretKey;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.security.Keys;

@Service
public class TokenService {

    private final SecretKey key;
    private final SecureRandom random = new SecureRandom();

    public TokenService(@Value("${app.jwt-secret}") String secret) {
        this.key = Keys.hmacShaKeyFor(secret.getBytes(StandardCharsets.UTF_8));
    }

    public String accessToken(long userId) {
        return accessToken(userId,0);
    }
    public String accessToken(long userId,long version) {
        Instant now = Instant.now();
        return Jwts.builder().subject(Long.toString(userId)).claim("sv",version).issuedAt(Date.from(now))
                .expiration(Date.from(now.plusSeconds(900))).signWith(key).compact();
    }

    public long verifyAccessToken(String token) {
        var claims=Jwts.parser().verifyWith(key).build().parseSignedClaims(token).getPayload();
        if(claims.get("purpose")!=null)throw new io.jsonwebtoken.JwtException("Invalid token purpose");
        return Long.parseLong(claims.getSubject());
    }

    public long accessVersion(String token){var claims=Jwts.parser().verifyWith(key).build().parseSignedClaims(token).getPayload();Number version=claims.get("sv",Number.class);return version==null?0:version.longValue();}
    public String adminTicket(long id,long version,String enrollment) {
        Instant now=Instant.now();
        return Jwts.builder().subject(Long.toString(id)).claim("purpose","admin-mfa").claim("version",version).claim("enroll",enrollment)
            .issuedAt(Date.from(now)).expiration(Date.from(now.plusSeconds(300))).signWith(key).compact();
    }
    public io.jsonwebtoken.Claims verifyAdminTicket(String ticket) {
        var claims=Jwts.parser().verifyWith(key).build().parseSignedClaims(ticket).getPayload();
        if(!"admin-mfa".equals(claims.get("purpose")))throw new io.jsonwebtoken.JwtException("Invalid token purpose");
        return claims;
    }
    public String newRefreshToken() {
        byte[] bytes = new byte[32];
        random.nextBytes(bytes);
        return Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
    }

    public String hash(String value) {
        try {
            return HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256")
                    .digest(value.getBytes(StandardCharsets.UTF_8)));
        } catch (NoSuchAlgorithmException ex) {
            throw new IllegalStateException("SHA-256 is unavailable", ex);
        }
    }
}
