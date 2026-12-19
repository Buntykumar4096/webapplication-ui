package com.roomkhojo;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;

@org.springframework.scheduling.annotation.EnableScheduling
@SpringBootApplication(exclude=org.springframework.boot.autoconfigure.security.servlet.UserDetailsServiceAutoConfiguration.class)
public class RoomKhojoApplication {
    public static void main(String[] args) {
        var context=SpringApplication.run(RoomKhojoApplication.class, args);
        if(java.util.Arrays.stream(args).anyMatch(value->value.equals("--admin.provision=true")||value.equals("--admin.recover=true")))context.close();
    }
}
