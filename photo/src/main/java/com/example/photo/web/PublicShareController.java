package com.example.photo.web;

import org.springframework.core.io.Resource;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import com.example.photo.service.PhotoService.StoredFile;
import com.example.photo.service.ShareService;
import com.example.photo.web.dto.Dtos.PublicAlbumDto;

/** Öffentliche Nur-Lese-Endpunkte für freigegebene Alben (ohne Login, siehe SecurityConfig). */
@RestController
@RequestMapping("/api/public/shares/{token}")
public class PublicShareController {

	private final ShareService shares;

	public PublicShareController(ShareService shares) {
		this.shares = shares;
	}

	@GetMapping
	public PublicAlbumDto album(@PathVariable String token) {
		return shares.album(token);
	}

	/** Ort innerhalb eines geteilten Urlaubs. */
	@GetMapping("/places/{placeId}")
	public PublicAlbumDto place(@PathVariable String token, @PathVariable Long placeId) {
		return shares.place(token, placeId);
	}

	@GetMapping("/photos/{photoId}/thumbnail")
	public ResponseEntity<Resource> thumbnail(@PathVariable String token, @PathVariable Long photoId) {
		return ImageResponses.serve(shares.thumbnail(token, photoId));
	}

	@GetMapping("/photos/{photoId}/file")
	public ResponseEntity<Resource> file(@PathVariable String token, @PathVariable Long photoId) {
		StoredFile file = shares.original(token, photoId);
		// Ohne Dateinamen ausliefern: Der Original-Dateiname bleibt privat.
		return ImageResponses.serve(new StoredFile(file.path(), file.contentType(), null));
	}
}
