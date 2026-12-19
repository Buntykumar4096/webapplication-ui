package com.roomkhojo.communication.controller;
import org.springframework.context.annotation.Configuration;import org.springframework.beans.factory.annotation.Value;
import org.springframework.web.socket.config.annotation.*;import com.roomkhojo.communication.service.CommunicationSocket;
@Configuration @EnableWebSocket public class CommunicationWebSocketConfig implements WebSocketConfigurer {
 private final CommunicationSocket socket;private final String[] origins;
 public CommunicationWebSocketConfig(CommunicationSocket socket,@Value("${COMMUNICATION_ALLOWED_ORIGINS:http://localhost:3000,http://127.0.0.1:3000,http://localhost:3100,http://127.0.0.1:3100}") String origins){this.socket=socket;this.origins=origins.split(",");}
 @Override public void registerWebSocketHandlers(WebSocketHandlerRegistry registry){registry.addHandler(socket,"/ws/communications").setAllowedOrigins(origins);}
}
