package com.roomkhojo.feedback.dto.response;
import java.time.Instant;
public record FeedbackResponse(long id,String message,String category,Long propertyId,String roomTitle,String ownerName,String status,String response,Instant createdAt,Instant updatedAt) {}
