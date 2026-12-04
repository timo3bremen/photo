package com.example.photo.web.dto;

import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Set;

import com.example.photo.model.AlbumType;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

/** Datenobjekte der REST-API. */
public final class Dtos {

	private Dtos() {
	}

	public record AlbumDto(
			Long id,
			String name,
			AlbumType type,
			String description,
			Long parentId,
			LocalDate startDate,
			LocalDate endDate,
			long photoCount,
			Long coverPhotoId,
			String shareToken,
			/** Nur bei Urlauben: zugeordnete Orte, sonst leer. */
			List<Long> placeIds,
			Instant createdAt) {
	}

	public record TripPlacesRequest(@NotNull Set<Long> placeIds) {
	}

	public record AlbumRequest(
			@NotBlank @Size(max = 200) String name,
			@NotNull AlbumType type,
			@Size(max = 10000) String description,
			Long parentId,
			LocalDate startDate,
			LocalDate endDate) {
	}

	public record AlbumRef(Long id, String name, AlbumType type) {
	}

	public record PhotoDto(
			Long id,
			String originalFilename,
			String contentType,
			long sizeBytes,
			Integer width,
			Integer height,
			boolean video,
			/** Nur bei Videos, sonst null. */
			Double durationSeconds,
			String description,
			LocalDateTime takenAt,
			Double latitude,
			Double longitude,
			/** Ortsname aus den GPS-Daten, null solange (noch) unbekannt. */
			String placeName,
			Instant uploadedAt,
			List<AlbumRef> albums,
			int commentCount) {
	}

	/** Teil-Update: Felder, die null sind, bleiben unverändert. */
	public record PhotoUpdateRequest(
			@Size(max = 10000) String description,
			Set<Long> albumIds) {
	}

	public record CommentDto(Long id, String author, String text, Instant createdAt) {
	}

	public record CommentRequest(@NotBlank @Size(max = 5000) String text) {
	}

	// ---------- Öffentliche Freigabe (Nur-Lese, ohne Login) ----------

	/**
	 * Bewusst ohne Dateiname und GPS-Koordinaten: Ein Freigabe-Link kann weitergeleitet
	 * werden, der Aufnahmeort (z. B. die eigene Wohnung) soll dabei nicht mitwandern.
	 */
	public record PublicPhotoDto(
			Long id,
			String description,
			LocalDateTime takenAt,
			Integer width,
			Integer height,
			boolean video,
			Double durationSeconds,
			List<CommentDto> comments) {
	}

	public record PublicAlbumDto(
			String name,
			AlbumType type,
			String description,
			LocalDate startDate,
			LocalDate endDate,
			List<PublicPhotoDto> photos,
			/** Bei geteilten Urlauben: die zugehörigen Orte (mit freigegeben). */
			List<PublicPlaceDto> places) {
	}

	public record PublicPlaceDto(Long id, String name, long photoCount, Long coverPhotoId) {
	}
}
