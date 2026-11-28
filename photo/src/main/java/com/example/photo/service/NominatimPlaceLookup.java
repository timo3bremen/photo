package com.example.photo.service;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Optional;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.ParameterizedTypeReference;
import org.springframework.http.HttpHeaders;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestClient;

/**
 * Reverse-Geocoding über Nominatim (OpenStreetMap). Nutzungsregeln: max. 1 Anfrage pro
 * Sekunde, eigener User-Agent, Ergebnisse speichern statt neu fragen. Das erledigt
 * {@link GeocodingJob}: Jeder Ort wird nur einmal nachgeschlagen und in der DB gespeichert.
 */
@Service
public class NominatimPlaceLookup implements PlaceLookup {

	private static final ParameterizedTypeReference<Map<String, Object>> MAP = new ParameterizedTypeReference<>() {
	};

	private final RestClient client;

	// Kein injizierter RestClient.Builder: Den gibt es in Boot 4 nur mit spring-boot-restclient.
	public NominatimPlaceLookup(@Value("${app.geocoding.url}") String url,
			@Value("${app.geocoding.user-agent}") String userAgent) {
		this.client = RestClient.builder().baseUrl(url)
				.defaultHeader(HttpHeaders.USER_AGENT, userAgent)
				.defaultHeader(HttpHeaders.ACCEPT_LANGUAGE, "de")
				.build();
	}

	@Override
	public Optional<String> lookup(double latitude, double longitude) {
		// zoom=14: Stadtteil-Ebene. Hausnummer/Straße wären für ein Fotoalbum zu genau.
		Map<String, Object> result = client.get()
				.uri("/reverse?format=jsonv2&zoom=14&lat={lat}&lon={lon}", latitude, longitude)
				.retrieve()
				.body(MAP);
		return Optional.ofNullable(result == null ? null : format(result));
	}

	/** Nominatim-Antwort → "Trastevere, Rom, Italien". */
	@SuppressWarnings("unchecked")
	static String format(Map<String, Object> result) {
		if (result.containsKey("error")) {
			return null;
		}
		Object raw = result.get("address");
		if (!(raw instanceof Map<?, ?>)) {
			return text(result.get("display_name"));
		}
		Map<String, Object> address = (Map<String, Object>) raw;

		String locality = first(address, "city", "town", "village", "municipality", "hamlet");
		String district = first(address, "suburb", "city_district", "borough", "quarter", "neighbourhood");
		List<String> parts = new ArrayList<>();
		add(parts, district);
		add(parts, locality);
		if (locality == null) {
			add(parts, first(address, "county", "state_district"));
			add(parts, first(address, "state"));
		}
		add(parts, first(address, "country"));
		return parts.isEmpty() ? text(result.get("display_name")) : String.join(", ", parts);
	}

	private static String first(Map<String, Object> address, String... keys) {
		for (String key : keys) {
			String value = text(address.get(key));
			if (value != null) {
				return value;
			}
		}
		return null;
	}

	private static void add(List<String> parts, String value) {
		if (value != null && !parts.contains(value)) {
			parts.add(value);
		}
	}

	private static String text(Object value) {
		return value instanceof String s && !s.isBlank() ? s.trim() : null;
	}
}
