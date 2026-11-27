package com.example.photo.auth;

import java.time.Duration;
import java.time.Instant;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.security.oauth2.jose.jws.MacAlgorithm;
import org.springframework.security.oauth2.jwt.JwsHeader;
import org.springframework.security.oauth2.jwt.JwtClaimsSet;
import org.springframework.security.oauth2.jwt.JwtEncoder;
import org.springframework.security.oauth2.jwt.JwtEncoderParameters;
import org.springframework.stereotype.Service;

@Service
public class TokenService {

	public record IssuedToken(String token, Instant expiresAt) {
	}

	private final JwtEncoder encoder;
	private final Duration validity;

	public TokenService(JwtEncoder encoder, @Value("${app.token-validity:30d}") Duration validity) {
		this.encoder = encoder;
		this.validity = validity;
	}

	public IssuedToken issue(String username) {
		Instant now = Instant.now();
		Instant expiresAt = now.plus(validity);
		JwtClaimsSet claims = JwtClaimsSet.builder()
				.issuer("photo")
				.subject(username)
				.issuedAt(now)
				.expiresAt(expiresAt)
				.build();
		JwsHeader header = JwsHeader.with(MacAlgorithm.HS256).build();
		String token = encoder.encode(JwtEncoderParameters.from(header, claims)).getTokenValue();
		return new IssuedToken(token, expiresAt);
	}
}
