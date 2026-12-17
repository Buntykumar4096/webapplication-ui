package com.roomkhojo.feedback.controller;

import static org.mockito.Mockito.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import com.roomkhojo.feedback.service.FeedbackService;
import com.roomkhojo.auth.repository.AuthRepository;
import com.roomkhojo.auth.service.TokenService;
import com.roomkhojo.config.SecurityConfig;
import com.roomkhojo.security.TokenFilter;

@WebMvcTest(FeedbackController.class)
@Import({SecurityConfig.class, TokenFilter.class})
class FeedbackControllerTest {
    @org.springframework.test.context.bean.override.mockito.MockitoBean
    com.roomkhojo.admin.service.AdminAuthService adminAuth;
    @Autowired MockMvc mvc;
    @MockitoBean FeedbackService service;
    @MockitoBean AuthRepository users;
    @MockitoBean TokenService tokens;

    @Test
    void feedbackRequiresLogin() throws Exception {
        mvc.perform(post("/api/v1/feedback").header("X-Requested-With", "RoomKhojo")
                .contentType("application/json").content("{\"message\":\"Useful website\"}"))
                .andExpect(status().isForbidden());
        verifyNoInteractions(service);
    }

    @Test
    void rejectsBlankFeedbackAndAttributesValidFeedbackToSession() throws Exception {
        when(tokens.verifyAccessToken("test")).thenReturn(42L);
        when(users.isActive(42L)).thenReturn(true);
        mvc.perform(post("/api/v1/feedback").header("Authorization", "Bearer test")
                .header("X-Requested-With", "RoomKhojo").contentType("application/json")
                .content("{\"message\":\"     \"}")).andExpect(status().isBadRequest());
        verifyNoInteractions(service);
        mvc.perform(post("/api/v1/feedback").header("Authorization", "Bearer test")
                .header("X-Requested-With", "RoomKhojo").contentType("application/json")
                .content("{\"message\":\"Useful website\",\"userId\":99}"))
                .andExpect(status().isCreated());
        verify(service).create(42L, "Useful website");
    }
    @Test
    void historyRequiresLoginAndAlwaysUsesAuthenticatedUser() throws Exception {
        mvc.perform(get("/api/v1/feedback/mine")).andExpect(status().isForbidden());
        when(tokens.verifyAccessToken("test")).thenReturn(42L);when(users.isActive(42L)).thenReturn(true);
        when(service.mine(42,0,10)).thenReturn(java.util.Map.of("items",java.util.List.of(),"total",0));
        mvc.perform(get("/api/v1/feedback/mine?userId=99").header("Authorization","Bearer test")).andExpect(status().isOk());
        verify(service).mine(42,0,10);verify(service,never()).mine(99,0,10);
    }
}
