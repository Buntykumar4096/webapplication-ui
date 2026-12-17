package com.roomkhojo.admin.service;

import java.nio.charset.StandardCharsets;
import java.security.*;
import java.time.Instant;
import java.util.*;
import javax.crypto.*;
import javax.crypto.spec.*;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.http.HttpStatus;

@Component
public class AdminCrypto {
    private final String encryptionKey;
    private final SecureRandom random = new SecureRandom();
    public AdminCrypto(@Value("${ADMIN_MFA_KEY:}") String encryptionKey) { this.encryptionKey = encryptionKey; }
    public String newSecret() {
        byte[] bytes = new byte[20]; random.nextBytes(bytes);
        StringBuilder encoded = new StringBuilder(); int buffer=0, bits=0;
        for (byte value : bytes) { buffer=(buffer<<8)|(value&255); bits+=8;
            while(bits>=5) { bits-=5; encoded.append("ABCDEFGHIJKLMNOPQRSTUVWXYZ234567".charAt((buffer>>bits)&31)); } }
        return encoded.toString();
    }
    public String encrypt(String secret) {
        try { byte[] iv=new byte[12];random.nextBytes(iv);Cipher cipher=Cipher.getInstance("AES/GCM/NoPadding");
            cipher.init(Cipher.ENCRYPT_MODE,key(),new GCMParameterSpec(128,iv));
            byte[] ciphertext=cipher.doFinal(secret.getBytes(StandardCharsets.UTF_8));
            byte[] result=new byte[iv.length+ciphertext.length];System.arraycopy(iv,0,result,0,iv.length);System.arraycopy(ciphertext,0,result,iv.length,ciphertext.length);
            return Base64.getEncoder().encodeToString(result);
        } catch(ResponseStatusException ex) {throw ex;} catch(Exception ex) {throw new IllegalStateException("MFA encryption failed");}
    }
    public String decrypt(String value) {
        try { byte[] data=Base64.getDecoder().decode(value);Cipher cipher=Cipher.getInstance("AES/GCM/NoPadding");
            cipher.init(Cipher.DECRYPT_MODE,key(),new GCMParameterSpec(128,Arrays.copyOfRange(data,0,12)));
            return new String(cipher.doFinal(Arrays.copyOfRange(data,12,data.length)),StandardCharsets.UTF_8);
        } catch(ResponseStatusException ex) {throw ex;} catch(Exception ex) {throw new IllegalStateException("MFA decryption failed");}
    }
    private SecretKeySpec key() {
        try {byte[] decoded=Base64.getDecoder().decode(encryptionKey);if(decoded.length!=32)throw new IllegalArgumentException();return new SecretKeySpec(decoded,"AES");}
        catch(Exception ex) {throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE,"Administrator MFA encryption is not configured");}
    }
    public long verify(String secret,String code,long lastStep) {
        if(code==null || !code.matches("[0-9]{6}"))return -1;
        long step=Instant.now().getEpochSecond()/30;
        for(long candidate=step-1;candidate<=step+1;candidate++) {
            if(candidate>lastStep && MessageDigest.isEqual(code.getBytes(StandardCharsets.US_ASCII),totp(secret,candidate).getBytes(StandardCharsets.US_ASCII)))return candidate;
        }return -1;
    }
    public String totp(String secret,long step) {
        try {int buffer=0,bits=0;var bytes=new java.io.ByteArrayOutputStream();
            for(char c:secret.toCharArray()){int index="ABCDEFGHIJKLMNOPQRSTUVWXYZ234567".indexOf(c);if(index<0)throw new IllegalArgumentException();buffer=(buffer<<5)|index;bits+=5;if(bits>=8){bits-=8;bytes.write((buffer>>bits)&255);}}
            byte[] time=java.nio.ByteBuffer.allocate(8).putLong(step).array();Mac mac=Mac.getInstance("HmacSHA1");mac.init(new SecretKeySpec(bytes.toByteArray(),"HmacSHA1"));
            byte[] hash=mac.doFinal(time);int offset=hash[19]&15;int binary=((hash[offset]&127)<<24)|((hash[offset+1]&255)<<16)|((hash[offset+2]&255)<<8)|(hash[offset+3]&255);
            return String.format(Locale.ROOT,"%06d",binary%1000000);
        }catch(Exception ex){throw new IllegalStateException("Unable to verify MFA");}
    }
}
