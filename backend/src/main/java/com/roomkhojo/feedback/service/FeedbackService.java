package com.roomkhojo.feedback.service;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import com.roomkhojo.feedback.repository.FeedbackRepository;

@Service
public class FeedbackService {
    private final FeedbackRepository repository;
    public FeedbackService(FeedbackRepository repository) { this.repository = repository; }
    @Transactional
    public void create(long userId, String message) { repository.create(userId, message.trim()); }
}
