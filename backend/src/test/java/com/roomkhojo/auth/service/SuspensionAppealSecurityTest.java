package com.roomkhojo.auth.service;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import static org.mockito.Mockito.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;
import com.roomkhojo.auth.controller.SuspensionAppealController;
import com.roomkhojo.admin.service.AdminAuthService;
import com.roomkhojo.auth.repository.AuthRepository;
import com.roomkhojo.config.SecurityConfig;
import com.roomkhojo.security.TokenFilter;
@WebMvcTest(SuspensionAppealController.class) @Import({SecurityConfig.class,TokenFilter.class})
class SuspensionAppealSecurityTest {
 @Autowired MockMvc mvc;@MockitoBean SuspensionAppealService service;@MockitoBean AdminAuthService admin;@MockitoBean TokenService tokens;@MockitoBean AuthRepository users;
 String body="{\"email\":\"owner@example.com\",\"password\":\"test-only-password\"}";
 @Test void appealWorksWithoutPublicLoginButStillRequiresApplicationHeader()throws Exception{
  when(service.access("owner@example.com","test-only-password",null)).thenReturn(java.util.Map.of("accountStatus","BLOCKED","appeals",java.util.List.of()));
  mvc.perform(post("/api/v1/auth/suspension").contentType("application/json").content(body)).andExpect(status().isForbidden());verifyNoInteractions(service);
  mvc.perform(post("/api/v1/auth/suspension").header("X-Requested-With","RoomKhojo").contentType("application/json").content(body)).andExpect(status().isOk()).andExpect(header().string("Cache-Control","no-store")).andExpect(cookie().doesNotExist("rk_refresh"));
  verify(service).limit(eq("owner@example.com"),anyString());verify(service).access("owner@example.com","test-only-password",null);
 }
 @Test void shortAppealIsRejectedBeforeService()throws Exception{
  mvc.perform(post("/api/v1/auth/suspension").header("X-Requested-With","RoomKhojo").contentType("application/json").content(body.substring(0,body.length()-1)+",\"message\":\"short\"}")).andExpect(status().isBadRequest());verifyNoInteractions(service);
 }
}
