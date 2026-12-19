package com.roomkhojo.auth.service;
import org.junit.jupiter.api.Test;import org.junit.jupiter.api.condition.EnabledIfEnvironmentVariable;import org.springframework.mail.javamail.JavaMailSenderImpl;
@EnabledIfEnvironmentVariable(named="RUN_LIVE_SMTP_CHECK",matches="true") class SmtpConnectionTest {
 @Test void configuredSmtpCredentialsCanAuthenticateWithoutSendingEmail()throws Exception{var mail=new JavaMailSenderImpl();mail.setHost(System.getenv("SMTP_HOST"));mail.setPort(Integer.parseInt(System.getenv().getOrDefault("SMTP_PORT","587")));mail.setUsername(System.getenv("SMTP_USERNAME"));mail.setPassword(System.getenv("SMTP_PASSWORD"));var p=mail.getJavaMailProperties();p.setProperty("mail.smtp.auth","true");p.setProperty("mail.smtp.starttls.enable","true");p.setProperty("mail.smtp.starttls.required","true");p.setProperty("mail.smtp.ssl.checkserveridentity","true");p.setProperty("mail.smtp.connectiontimeout","8000");p.setProperty("mail.smtp.timeout","8000");mail.testConnection();}
}
