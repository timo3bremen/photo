package com.example.photo.config;

import java.nio.charset.StandardCharsets;
import java.security.SecureRandom;
import java.util.ArrayList;
import java.util.List;

import javax.crypto.SecretKey;
import javax.crypto.spec.SecretKeySpec;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpMethod;
import org.springframework.security.config.Customizer;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.core.userdetails.User;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.security.core.userdetails.UserDetailsService;
import org.springframework.security.crypto.factory.PasswordEncoderFactories;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.oauth2.jose.jws.MacAlgorithm;
import org.springframework.security.oauth2.jwt.JwtDecoder;
import org.springframework.security.oauth2.jwt.JwtEncoder;
import org.springframework.security.oauth2.jwt.NimbusJwtDecoder;
import org.springframework.security.oauth2.jwt.NimbusJwtEncoder;
import org.springframework.security.oauth2.server.resource.web.BearerTokenResolver;
import org.springframework.security.oauth2.server.resource.web.DefaultBearerTokenResolver;
import org.springframework.security.provisioning.InMemoryUserDetailsManager;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.web.cors.CorsConfiguration;
import org.springframework.web.cors.CorsConfigurationSource;
import org.springframework.web.cors.UrlBasedCorsConfigurationSource;

import com.nimbusds.jose.jwk.source.ImmutableSecret;

import jakarta.servlet.DispatcherType;

@Configuration
public class SecurityConfig {

	private static final Logger log = LoggerFactory.getLogger(SecurityConfig.class);

	@Bean
	SecurityFilterChain securityFilterChain(HttpSecurity http) throws Exception {
		http
				.cors(Customizer.withDefaults())
				// Reine JSON-API mit Bearer-Token, keine Cookies: CSRF-Schutz nicht nötig.
				.csrf(csrf -> csrf.disable())
				.sessionManagement(s -> s.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
				.authorizeHttpRequests(auth -> auth
						// Fehlerseite freigeben, sonst gehen Fehlermeldungen (400, 404 …) verloren.
						.dispatcherTypeMatchers(DispatcherType.ERROR).permitAll()
						.requestMatchers(HttpMethod.OPTIONS, "/**").permitAll()
						.requestMatchers("/api/health").permitAll()
						.requestMatchers(HttpMethod.POST, "/api/auth/login").permitAll()
						// Freigegebene Alben: Zugriff über den geheimen Schlüssel im Pfad, nur lesend.
						.requestMatchers(HttpMethod.GET, "/api/public/**").permitAll()
						.anyRequest().authenticated())
				.oauth2ResourceServer(o -> o.jwt(Customizer.withDefaults()));
		return http.build();
	}

	/**
	 * Token aus dem Authorization-Header, bei GET auch aus dem Query-Parameter
	 * access_token. Das brauchen img-Tags, die keine Header mitschicken können.
	 */
	@Bean
	BearerTokenResolver bearerTokenResolver() {
		DefaultBearerTokenResolver resolver = new DefaultBearerTokenResolver();
		resolver.setAllowUriQueryParameter(true);
		return resolver;
	}

	@Bean
	SecretKey jwtSecretKey(@Value("${app.jwt-secret:}") String secret) {
		byte[] bytes;
		if (secret == null || secret.isBlank()) {
			log.warn("APP_JWT_SECRET ist nicht gesetzt: zufälliger Schlüssel, Logins gelten nur bis zum Neustart.");
			bytes = new byte[32];
			new SecureRandom().nextBytes(bytes);
		} else {
			bytes = secret.getBytes(StandardCharsets.UTF_8);
			if (bytes.length < 32) {
				throw new IllegalStateException("APP_JWT_SECRET muss mindestens 32 Zeichen lang sein.");
			}
		}
		return new SecretKeySpec(bytes, "HmacSHA256");
	}

	@Bean
	JwtEncoder jwtEncoder(SecretKey key) {
		return new NimbusJwtEncoder(new ImmutableSecret<>(key));
	}

	@Bean
	JwtDecoder jwtDecoder(SecretKey key) {
		return NimbusJwtDecoder.withSecretKey(key).macAlgorithm(MacAlgorithm.HS256).build();
	}

	@Bean
	PasswordEncoder passwordEncoder() {
		return PasswordEncoderFactories.createDelegatingPasswordEncoder();
	}

	/** Benutzer aus APP_USERS, Format: name:passwort,name2:passwort2 */
	@Bean
	UserDetailsService userDetailsService(@Value("${app.users:}") String spec, PasswordEncoder encoder) {
		List<UserDetails> users = new ArrayList<>();
		for (String entry : spec.split(",")) {
			if (entry.isBlank()) {
				continue;
			}
			int sep = entry.indexOf(':');
			if (sep <= 0 || sep == entry.length() - 1) {
				throw new IllegalStateException("APP_USERS: ungültiger Eintrag, erwartet name:passwort");
			}
			users.add(User.withUsername(entry.substring(0, sep).trim())
					.password(encoder.encode(entry.substring(sep + 1)))
					.roles("USER")
					.build());
		}
		if (users.isEmpty()) {
			throw new IllegalStateException("APP_USERS ist leer. Beispiel: APP_USERS=timo:geheimes-passwort");
		}
		return new InMemoryUserDetailsManager(users);
	}

	@Bean
	CorsConfigurationSource corsConfigurationSource(
			@Value("${app.cors.allowed-origins}") List<String> allowedOrigins) {
		CorsConfiguration config = new CorsConfiguration();
		config.setAllowedOrigins(allowedOrigins);
		config.setAllowedMethods(List.of("GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"));
		config.setAllowedHeaders(List.of("Authorization", "Content-Type"));
		config.setMaxAge(3600L);

		UrlBasedCorsConfigurationSource source = new UrlBasedCorsConfigurationSource();
		source.registerCorsConfiguration("/api/**", config);
		return source;
	}
}
