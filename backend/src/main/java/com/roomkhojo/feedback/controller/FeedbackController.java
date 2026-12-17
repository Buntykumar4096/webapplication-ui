package com.roomkhojo.feedback.controller;

import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import com.roomkhojo.feedback.dto.request.FeedbackRequest;
import com.roomkhojo.feedback.service.FeedbackService;

@RestController
@RequestMapping("/api/v1/feedback")
public class FeedbackController {
    private final FeedbackService service;
    public FeedbackController(FeedbackService service) { this.service = service; }
    @org.springframework.web.bind.annotation.GetMapping("/mine")
    public java.util.Map<String,Object> mine(Authentication authentication,@org.springframework.web.bind.annotation.RequestParam(defaultValue="0") int page,@org.springframework.web.bind.annotation.RequestParam(defaultValue="10") int size){return service.mine(Long.parseLong(authentication.getName()),page,size);}
    @org.springframework.web.bind.annotation.GetMapping("/context/{id}")
    public com.roomkhojo.feedback.dto.response.FeedbackRoomResponse context(Authentication authentication,@org.springframework.web.bind.annotation.PathVariable long id){return service.context(Long.parseLong(authentication.getName()),id);}
    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public void create(Authentication authentication, @Valid @RequestBody FeedbackRequest request) {
        if(request.category()==null && request.propertyId()==null)service.create(Long.parseLong(authentication.getName()), request.message());
        else service.report(Long.parseLong(authentication.getName()),request);
    }
}
