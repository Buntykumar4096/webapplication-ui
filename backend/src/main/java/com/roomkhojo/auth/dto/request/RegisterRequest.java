package com.roomkhojo.auth.dto.request;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record RegisterRequest(
        @NotBlank @Size(max = 100) String name,
        @NotBlank @Email @Size(max = 254) String email,
        @NotBlank @Size(min = 10, max = 72) String password,
        @jakarta.validation.constraints.NotNull @jakarta.validation.constraints.Pattern(regexp="[0-9]{10}") String mobile) {
    public RegisterRequest(String name,String email,String password){this(name,email,password,null); }
    @Override public String toString(){return "Registration request [redacted]";}
}
