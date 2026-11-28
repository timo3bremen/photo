package com.example.photo.service;

import java.time.Instant;
import java.time.LocalDateTime;
import java.time.OffsetDateTime;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.time.format.DateTimeParseException;
import java.util.HashMap;
import java.util.Map;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/** Per ffprobe gelesene Video-Metadaten. Alle Felder können null sein. */
public record VideoInfo(LocalDateTime takenAt, Double latitude, Double longitude, Integer width, Integer height,
		Double durationSeconds) {

	static final VideoInfo EMPTY = new VideoInfo(null, null, null, null, null, null);

	/**
	 * Videos speichern den Aufnahmezeitpunkt meist in UTC. Fotos dagegen in Ortszeit
	 * (EXIF). Damit beide gleich sortiert werden, wird UTC in deutsche Zeit umgerechnet.
	 */
	private static final ZoneId LOCAL_ZONE = ZoneId.of("Europe/Berlin");

	/** iPhone: "2024-06-01T12:00:00+0200" (Ortszeit mit Offset). */
	private static final DateTimeFormatter APPLE_DATE = DateTimeFormatter.ofPattern("yyyy-MM-dd'T'HH:mm:ss[.SSS]Z");

	/** ISO 6709, z. B. "+52.5200+013.4050+034.000/". */
	private static final Pattern ISO6709 = Pattern.compile("^([+-]\\d+(?:\\.\\d+)?)([+-]\\d+(?:\\.\\d+)?)");

	/**
	 * Wertet die Ausgabe von
	 * {@code ffprobe -show_streams -show_format -of default=noprint_wrappers=1} aus
	 * (eine Zeile pro {@code key=value}, Tags als {@code TAG:key=value}).
	 */
	public static VideoInfo parseFfprobe(String output) {
		Map<String, String> values = new HashMap<>();
		for (String line : output.split("\\R")) {
			int eq = line.indexOf('=');
			if (eq > 0) {
				String value = line.substring(eq + 1).trim();
				if (!value.isEmpty() && !"N/A".equals(value)) {
					values.putIfAbsent(line.substring(0, eq).trim(), value);
				}
			}
		}

		Integer width = parseInt(values.get("width"));
		Integer height = parseInt(values.get("height"));
		Double duration = parseDouble(values.get("duration"));

		// Hochkant-Videos sind oft quer gespeichert und nur als "gedreht" markiert.
		Integer rotation = parseInt(values.getOrDefault("rotation", values.get("TAG:rotate")));
		if (rotation != null && Math.abs(rotation) % 180 == 90 && width != null && height != null) {
			int tmp = width;
			width = height;
			height = tmp;
		}

		LocalDateTime takenAt = parseAppleDate(values.get("TAG:com.apple.quicktime.creationdate"));
		if (takenAt == null) {
			takenAt = parseUtc(values.get("TAG:creation_time"));
		}

		Double latitude = null;
		Double longitude = null;
		for (Map.Entry<String, String> e : values.entrySet()) {
			if (e.getKey().startsWith("TAG:") && e.getKey().toLowerCase().contains("location")) {
				Matcher m = ISO6709.matcher(e.getValue());
				if (m.find()) {
					double lat = Double.parseDouble(m.group(1));
					double lon = Double.parseDouble(m.group(2));
					if (Math.abs(lat) <= 90 && Math.abs(lon) <= 180 && (lat != 0 || lon != 0)) {
						latitude = lat;
						longitude = lon;
						break;
					}
				}
			}
		}

		return new VideoInfo(takenAt, latitude, longitude, width, height, duration);
	}

	private static LocalDateTime parseAppleDate(String value) {
		if (value == null) {
			return null;
		}
		try {
			return plausible(OffsetDateTime.parse(value, APPLE_DATE).toLocalDateTime());
		} catch (DateTimeParseException e) {
			return null;
		}
	}

	private static LocalDateTime parseUtc(String value) {
		if (value == null) {
			return null;
		}
		try {
			return plausible(LocalDateTime.ofInstant(Instant.parse(value), LOCAL_ZONE));
		} catch (DateTimeParseException e) {
			return null;
		}
	}

	/** Manche Geräte schreiben 1904 oder 1970, wenn sie die Uhrzeit nicht kennen. */
	private static LocalDateTime plausible(LocalDateTime t) {
		return t.getYear() < 1990 ? null : t;
	}

	private static Integer parseInt(String value) {
		if (value == null) {
			return null;
		}
		try {
			return (int) Math.round(Double.parseDouble(value));
		} catch (NumberFormatException e) {
			return null;
		}
	}

	private static Double parseDouble(String value) {
		if (value == null) {
			return null;
		}
		try {
			return Double.parseDouble(value);
		} catch (NumberFormatException e) {
			return null;
		}
	}
}
