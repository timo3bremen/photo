package com.example.photo.auth;

import java.time.Instant;

import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.security.core.userdetails.UserDetailsService;
import org.springframework.security.core.userdetails.UsernameNotFoundException;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;

@RestController
@RequestMapping("/api/auth")
public class AuthController {

	public record LoginRequest(@NotBlank String username, @NotBlank String password) {
	}

	public record LoginResponse(String token, String username, Instant expiresAt) {
	}

	public record Me(String username) {
	}

	private final UserDetailsService users;
	private final PasswordEncoder passwordEncoder;
	private final TokenService tokenService;

	public AuthController(UserDetailsService users, PasswordEncoder passwordEncoder, TokenService tokenService) {
		this.users = users;
		this.passwordEncoder = passwordEncoder;
		this.tokenService = tokenService;
	}

	@PostMapping("/login")
	public LoginResponse login(@Valid @RequestBody LoginRequest request) {
		UserDetails user;
		try {
			user = users.loadUserByUsername(request.username().trim());
		} catch (UsernameNotFoundException e) {
			throw invalidLogin();
		}
		if (!passwordEncoder.matches(request.password(), user.getPassword())) {
			throw invalidLogin();
		}
		TokenService.IssuedToken token = tokenService.issue(user.getUsername());
		return new LoginResponse(token.token(), user.getUsername(), token.expiresAt());
	}

	@GetMapping("/me")
	public Me me(Authentication authentication) {
		return new Me(authentication.getName());
	}

	private static ResponseStatusException invalidLogin() {
		return new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Benutzername oder Passwort falsch");
	}
}
