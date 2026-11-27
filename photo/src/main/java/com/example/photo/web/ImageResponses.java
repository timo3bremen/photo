package com.example.photo.web;

import java.nio.charset.StandardCharsets;
import java.time.Duration;

import org.springframework.core.io.FileSystemResource;
import org.springframework.core.io.Resource;
import org.springframework.http.CacheControl;
import org.springframework.http.ContentDisposition;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;

import com.example.photo.service.PhotoService.StoredFile;

/** Liefert gespeicherte Bilddateien aus. */
final class ImageResponses {

	/** Bilddateien ändern sich nie (neuer Upload = neuer Key), dürfen also lange im Browser-Cache bleiben. */
	private static final CacheControl IMAGE_CACHE = CacheControl.maxAge(Duration.ofDays(365)).cachePrivate();

	private ImageResponses() {
	}

	static ResponseEntity<Resource> serve(StoredFile file) {
		FileSystemResource resource = new FileSystemResource(file.path());
		if (!resource.exists()) {
			return ResponseEntity.notFound().build();
		}
		ResponseEntity.BodyBuilder response = ResponseEntity.ok()
				.contentType(MediaType.parseMediaType(file.contentType()))
				.cacheControl(IMAGE_CACHE);
		if (file.filename() != null) {
			response.header(HttpHeaders.CONTENT_DISPOSITION,
					ContentDisposition.inline().filename(file.filename(), StandardCharsets.UTF_8).build().toString());
		}
		return response.body(resource);
	}
}
