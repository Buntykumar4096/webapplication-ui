package com.roomkhojo.property;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import com.roomkhojo.property.controller.PropertyPosterController;
import com.roomkhojo.property.service.PropertyPosterService;
import com.roomkhojo.admin.service.AdminAuthService;
import com.roomkhojo.auth.repository.AuthRepository;
import com.roomkhojo.auth.service.TokenService;
import com.roomkhojo.config.SecurityConfig;
import com.roomkhojo.security.TokenFilter;
import static org.mockito.Mockito.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@WebMvcTest(PropertyPosterController.class)
@Import({SecurityConfig.class,TokenFilter.class})
class PropertyPosterSecurityTest {
 @Autowired MockMvc mvc;
 @MockitoBean PropertyPosterService posters;
 @MockitoBean AdminAuthService admin;
 @MockitoBean TokenService tokens;
 @MockitoBean AuthRepository users;
 @Test void publicVisitsDoNotGrantOwnerAccessAndRequireApplicationHeader() throws Exception {
   mvc.perform(get("/api/v1/owner/properties/1/poster")).andExpect(status().isForbidden());
   mvc.perform(get("/api/v1/owner/properties/1/qr-stats")).andExpect(status().isForbidden());
   verifyNoInteractions(posters);
   mvc.perform(post("/api/v1/properties/1/qr-visit")).andExpect(status().isForbidden());verifyNoInteractions(posters);
   mvc.perform(post("/api/v1/properties/1/qr-visit").header("X-Requested-With","RoomKhojo")).andExpect(status().isNoContent());verify(posters).visit(1);
 }
}
