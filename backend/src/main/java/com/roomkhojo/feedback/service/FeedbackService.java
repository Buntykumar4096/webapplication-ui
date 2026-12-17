package com.roomkhojo.feedback.service;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import com.roomkhojo.feedback.repository.FeedbackRepository;

@Service
public class FeedbackService {
    private final FeedbackRepository repository;
    public FeedbackService(FeedbackRepository repository) { this.repository = repository; }
    @Transactional(readOnly=true)
    public java.util.Map<String,Object> mine(long userId,int page,int size){
        if(page<0||page>10000||size<1||size>50)throw new org.springframework.web.server.ResponseStatusException(org.springframework.http.HttpStatus.BAD_REQUEST,"Invalid pagination");
        return repository.mine(userId,page,size);
    }
    @Transactional(readOnly=true)
    public com.roomkhojo.feedback.dto.response.FeedbackRoomResponse context(long userId,long id){return repository.context(userId,id).orElseThrow(()->new org.springframework.web.server.ResponseStatusException(org.springframework.http.HttpStatus.NOT_FOUND,"Room unavailable for reporting"));}
    @Transactional
    public void report(long userId,com.roomkhojo.feedback.dto.request.FeedbackRequest request) {
        String category=request.category()==null?"GENERAL_FEEDBACK":request.category();
        if(!java.util.Set.of("GENERAL_FEEDBACK","FAKE_LISTING","INCORRECT_INFORMATION","MISLEADING_PHOTOS","ROOM_UNAVAILABLE","OWNER_COMPLAINT").contains(category))throw new org.springframework.web.server.ResponseStatusException(org.springframework.http.HttpStatus.BAD_REQUEST,"Invalid report category");
        if(!category.equals("GENERAL_FEEDBACK")&&request.propertyId()==null)throw new org.springframework.web.server.ResponseStatusException(org.springframework.http.HttpStatus.BAD_REQUEST,"Open the room and choose Report room or Complain about owner first");
        repository.create(userId,request.message().trim(),category,request.propertyId());
    }
    @Transactional
    public void create(long userId, String message) { repository.create(userId, message.trim()); }
}
