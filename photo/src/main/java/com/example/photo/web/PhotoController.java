package com.example.photo.web;

import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.List;

import org.springframework.core.io.FileSystemResource;
import org.springframework.core.io.Resource;
import org.springframework.http.CacheControl;
import org.springframework.http.ContentDisposition;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RequestPart;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

import com.example.photo.service.PhotoService;
import com.example.photo.service.PhotoService.StoredFile;
import com.example.photo.web.dto.Dtos.CommentDto;
import com.example.photo.web.dto.Dtos.CommentRequest;
import com.example.photo.web.dto.Dtos.PhotoDto;
import com.example.photo.web.dto.Dtos.PhotoUpdateRequest;

import jakarta.validation.Valid;

@RestController
@RequestMapping("/api")
public class PhotoController {

	/** Bilddateien ändern sich nie (neuer Upload = neuer Key), dürfen also lange im Browser-Cache bleiben. */
	private static final CacheControl IMAGE_CACHE = CacheControl.maxAge(Duration.ofDays(365)).cachePrivate();

	private final PhotoService photos;

	public PhotoController(PhotoService photos) {
		this.photos = photos;
	}

	/** Alle Fotos, neueste zuerst. Mit {@code unsorted=true} nur Fotos ohne Album. */
	@GetMapping("/photos")
	public List<PhotoDto> list(@RequestParam(defaultValue = "false") boolean unsorted) {
		return photos.list(null, unsorted);
	}

	@PostMapping(path = "/photos", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
	@ResponseStatus(HttpStatus.CREATED)
	public PhotoDto upload(@RequestPart("file") MultipartFile file,
			@RequestParam(required = false) Long albumId) {
		return photos.upload(file, albumId);
	}

	@GetMapping("/photos/{id}")
	public PhotoDto get(@PathVariable Long id) {
		return photos.get(id);
	}

	@PatchMapping("/photos/{id}")
	public PhotoDto update(@PathVariable Long id, @Valid @RequestBody PhotoUpdateRequest request) {
		return photos.update(id, request);
	}

	@DeleteMapping("/photos/{id}")
	@ResponseStatus(HttpStatus.NO_CONTENT)
	public void delete(@PathVariable Long id) {
		photos.delete(id);
	}

	@GetMapping("/photos/{id}/file")
	public ResponseEntity<Resource> file(@PathVariable Long id) {
		return serve(photos.original(id));
	}

	@GetMapping("/photos/{id}/thumbnail")
	public ResponseEntity<Resource> thumbnail(@PathVariable Long id) {
		return serve(photos.thumbnail(id));
	}

	@GetMapping("/photos/{id}/comments")
	public List<CommentDto> comments(@PathVariable Long id) {
		return photos.comments(id);
	}

	@PostMapping("/photos/{id}/comments")
	@ResponseStatus(HttpStatus.CREATED)
	public CommentDto addComment(@PathVariable Long id, @Valid @RequestBody CommentRequest request,
			Authentication authentication) {
		return photos.addComment(id, authentication.getName(), request.text());
	}

	@DeleteMapping("/comments/{id}")
	@ResponseStatus(HttpStatus.NO_CONTENT)
	public void deleteComment(@PathVariable Long id, Authentication authentication) {
		photos.deleteComment(id, authentication.getName());
	}

	private static ResponseEntity<Resource> serve(StoredFile file) {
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
