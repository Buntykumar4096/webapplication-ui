package com.roomkhojo.auth.service;
import org.springframework.stereotype.Component;import org.springframework.beans.factory.annotation.Value;
@Component public class AuthMailReadiness {
 private final AuthMailService mail;private final boolean enabled;
 public AuthMailReadiness(AuthMailService mail,@Value("${app.auth.mail-check-on-start:false}") boolean enabled){this.mail=mail;this.enabled=enabled;}
 @jakarta.annotation.PostConstruct public void verify(){if(enabled)mail.checkConnection();}
}
