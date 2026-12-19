package com.roomkhojo.auth.service;
import javax.crypto.Mac;import javax.crypto.spec.SecretKeySpec;import java.nio.charset.StandardCharsets;import java.security.SecureRandom;import java.security.MessageDigest;import java.util.HexFormat;import java.util.Locale;
import org.springframework.stereotype.Component;import org.springframework.beans.factory.annotation.Value;
@Component public class OtpCrypto {
 private final byte[] key; private final SecureRandom random=new SecureRandom();
 public OtpCrypto(@Value("${app.auth.otp-secret}") String secret){if(secret.length()<32)throw new IllegalArgumentException("AUTH_OTP_SECRET must contain at least 32 characters");key=secret.getBytes(StandardCharsets.UTF_8);}
 public String code(){return String.format(Locale.ROOT,"%06d",random.nextInt(1000000));}
 public String hash(String context,String value){try{Mac mac=Mac.getInstance("HmacSHA256");mac.init(new SecretKeySpec(key,"HmacSHA256"));return HexFormat.of().formatHex(mac.doFinal((context+":"+value).getBytes(StandardCharsets.UTF_8)));}catch(java.security.GeneralSecurityException ex){throw new IllegalStateException("OTP protection unavailable");}}
 public boolean matches(String expected,String context,String code){return MessageDigest.isEqual(expected.getBytes(StandardCharsets.US_ASCII),hash(context,code).getBytes(StandardCharsets.US_ASCII));}
}
