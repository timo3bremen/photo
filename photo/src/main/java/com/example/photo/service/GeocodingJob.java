package com.example.photo.service;

import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

import com.example.photo.model.Photo;
import com.example.photo.repository.PhotoRepository;

/**
 * Schlägt im Hintergrund zu jedem Foto mit GPS den Ortsnamen nach und speichert ihn.
 * Neue Uploads bekommen ihren Ort so innerhalb etwa einer Minute, ältere Fotos werden
 * nach und nach nachgetragen. Abschaltbar mit GEOCODING_ENABLED=false.
 */
@Component
public class GeocodingJob {

	private static final Logger log = LoggerFactory.getLogger(GeocodingJob.class);

	/** Nominatim erlaubt höchstens eine Anfrage pro Sekunde. */
	private static final long PAUSE_MS = 1100;

	private final PhotoRepository photos;
	private final PlaceLookup lookup;
	private final boolean enabled;

	public GeocodingJob(PhotoRepository photos, PlaceLookup lookup,
			@Value("${app.geocoding.enabled:true}") boolean enabled) {
		this.photos = photos;
		this.lookup = lookup;
		this.enabled = enabled;
	}

	@Scheduled(initialDelay = 20_000, fixedDelay = 60_000)
	public void scheduled() {
		if (enabled) {
			resolvePending();
		}
	}

	/** Verarbeitet bis zu 50 Fotos. Bei Netzwerkfehlern Abbruch, nächster Versuch beim nächsten Lauf. */
	public int resolvePending() {
		List<Photo> pending = photos.findTop50ByLatitudeIsNotNullAndLongitudeIsNotNullAndPlaceResolvedIsNullOrderByIdAsc();
		// Fotos vom selben Fleck (auf ~100 m gerundet) nur einmal nachschlagen.
		Map<String, Optional<String>> cache = new HashMap<>();
		int resolved = 0;
		for (Photo photo : pending) {
			double lat = round(photo.getLatitude());
			double lon = round(photo.getLongitude());
			String cacheKey = lat + "," + lon;
			Optional<String> place = cache.get(cacheKey);
			if (place == null) {
				try {
					if (!cache.isEmpty()) {
						Thread.sleep(PAUSE_MS);
					}
					place = lookup.lookup(lat, lon);
				} catch (InterruptedException e) {
					Thread.currentThread().interrupt();
					return resolved;
				} catch (RuntimeException e) {
					log.warn("Ort für Foto {} nicht ermittelbar, neuer Versuch später: {}", photo.getId(), e.getMessage());
					return resolved;
				}
				cache.put(cacheKey, place);
			}
			photos.setPlace(photo.getId(), place.map(p -> p.length() > 300 ? p.substring(0, 300) : p).orElse(null));
			resolved++;
		}
		return resolved;
	}

	private static double round(double value) {
		return Math.round(value * 1000) / 1000.0;
	}
}
