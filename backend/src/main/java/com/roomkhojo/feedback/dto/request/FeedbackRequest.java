package com.roomkhojo.feedback.dto.request;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record FeedbackRequest(@NotBlank @Size(min = 5, max = 2000) String message, @Size(max=40) String category, @jakarta.validation.constraints.Positive Long propertyId) {
    public FeedbackRequest(String message){this(message,null,null);}
}
