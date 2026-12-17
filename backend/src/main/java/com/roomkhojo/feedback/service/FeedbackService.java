package com.roomkhojo.feedback.service;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import com.roomkhojo.feedback.repository.FeedbackRepository;

@Service
public class FeedbackService {
    private final FeedbackRepository repository;
    public FeedbackService(FeedbackRepository repository) { this.repository = repository; }
    @Transactional
    public void report(long userId,com.roomkhojo.feedback.dto.request.FeedbackRequest request) {
        String category=request.category()==null?"GENERAL_FEEDBACK":request.category();
        if(!java.util.Set.of("GENERAL_FEEDBACK","FAKE_LISTING","INCORRECT_INFORMATION","MISLEADING_PHOTOS","ROOM_UNAVAILABLE","OWNER_COMPLAINT").contains(category))throw new org.springframework.web.server.ResponseStatusException(org.springframework.http.HttpStatus.BAD_REQUEST,"Invalid report category");
        repository.create(userId,request.message().trim(),category,request.propertyId());
    }
    @Transactional
    public void create(long userId, String message) { repository.create(userId, message.trim()); }
}
