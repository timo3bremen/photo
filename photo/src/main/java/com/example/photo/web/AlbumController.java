package com.example.photo.web;

import java.util.List;

import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import com.example.photo.model.AlbumType;
import com.example.photo.service.AlbumService;
import com.example.photo.service.PhotoService;
import com.example.photo.web.dto.Dtos.AlbumDto;
import com.example.photo.web.dto.Dtos.AlbumRequest;
import com.example.photo.web.dto.Dtos.PhotoDto;
import com.example.photo.web.dto.Dtos.TripPlacesRequest;

import jakarta.validation.Valid;

@RestController
@RequestMapping("/api/albums")
public class AlbumController {

	private final AlbumService albums;
	private final PhotoService photos;

	public AlbumController(AlbumService albums, PhotoService photos) {
		this.albums = albums;
		this.photos = photos;
	}

	@GetMapping
	public List<AlbumDto> list(@RequestParam(required = false) AlbumType type) {
		return albums.list(type);
	}

	@PostMapping
	@ResponseStatus(HttpStatus.CREATED)
	public AlbumDto create(@Valid @RequestBody AlbumRequest request) {
		return albums.create(request);
	}

	@GetMapping("/{id}")
	public AlbumDto get(@PathVariable Long id) {
		return albums.get(id);
	}

	@PutMapping("/{id}")
	public AlbumDto update(@PathVariable Long id, @Valid @RequestBody AlbumRequest request) {
		return albums.update(id, request);
	}

	@DeleteMapping("/{id}")
	@ResponseStatus(HttpStatus.NO_CONTENT)
	public void delete(@PathVariable Long id) {
		albums.delete(id);
	}

	/** Orte eines Urlaubs festlegen. */
	@PutMapping("/{id}/places")
	public AlbumDto setPlaces(@PathVariable Long id, @Valid @RequestBody TripPlacesRequest request) {
		return albums.setPlaces(id, request.placeIds());
	}

	/** Freigabe-Link erstellen (oder bestehenden liefern). */
	@PostMapping("/{id}/share")
	public AlbumDto share(@PathVariable Long id) {
		return albums.share(id);
	}

	/** Freigabe beenden. */
	@DeleteMapping("/{id}/share")
	@ResponseStatus(HttpStatus.NO_CONTENT)
	public void unshare(@PathVariable Long id) {
		albums.unshare(id);
	}

	@GetMapping("/{id}/photos")
	public List<PhotoDto> photos(@PathVariable Long id) {
		return photos.list(id, false);
	}
}
