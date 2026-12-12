package com.roomkhojo.auth.dto.response;

import java.util.List;

public record AuthenticatedUserResponse(long id, String name, String email, List<String> roles) {
}
