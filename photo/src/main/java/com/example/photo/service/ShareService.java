package com.example.photo.service;

import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import com.example.photo.model.Album;
import com.example.photo.model.Photo;
import com.example.photo.repository.AlbumRepository;
import com.example.photo.repository.PhotoRepository;
import com.example.photo.service.PhotoService.StoredFile;
import com.example.photo.web.dto.Dtos.PublicAlbumDto;
import com.example.photo.web.dto.Dtos.PublicPhotoDto;
import com.example.photo.web.dto.Dtos.PublicPlaceDto;

/**
 * Nur-Lese-Zugriff auf freigegebene Alben über den geheimen Link, ohne Login.
 * Bei einem geteilten Urlaub sind auch die ihm zugeordneten Orte freigegeben.
 */
@Service
@Transactional(readOnly = true)
public class ShareService {

	private final AlbumRepository albums;
	private final PhotoRepository photos;
	private final PhotoService photoService;

	public ShareService(AlbumRepository albums, PhotoRepository photos, PhotoService photoService) {
		this.albums = albums;
		this.photos = photos;
		this.photoService = photoService;
	}

	public PublicAlbumDto album(String token) {
		Album album = findShared(token);
		List<PublicPlaceDto> places = album.getPlaces().stream()
				.sorted(Comparator.comparing(Album::getName, String.CASE_INSENSITIVE_ORDER))
				.map(p -> new PublicPlaceDto(
						p.getId(),
						p.getName(),
						photos.countByAlbumsId(p.getId()),
						photos.findFirstByAlbumsIdOrderByTakenAtAscIdAsc(p.getId()).map(Photo::getId).orElse(null)))
				.toList();
		return toDto(album, places);
	}

	/** Ein Ort innerhalb eines geteilten Urlaubs. */
	public PublicAlbumDto place(String token, Long placeId) {
		Album album = findShared(token);
		Album place = album.getPlaces().stream()
				.filter(p -> p.getId().equals(placeId))
				.findFirst()
				.orElseThrow(ShareService::notFound);
		return toDto(place, List.of());
	}

	public StoredFile thumbnail(String token, Long photoId) {
		checkAccess(token, photoId);
		return photoService.thumbnail(photoId);
	}

	public StoredFile original(String token, Long photoId) {
		checkAccess(token, photoId);
		return photoService.original(photoId);
	}

	/** Nur Fotos, die tatsächlich im freigegebenen Album (oder einem seiner Orte) liegen. */
	private void checkAccess(String token, Long photoId) {
		Album album = findShared(token);
		List<Long> albumIds = new ArrayList<>();
		albumIds.add(album.getId());
		album.getPlaces().forEach(p -> albumIds.add(p.getId()));
		if (!photos.existsByIdAndAlbumsIdIn(photoId, albumIds)) {
			throw notFound();
		}
	}

	private PublicAlbumDto toDto(Album album, List<PublicPlaceDto> places) {
		return new PublicAlbumDto(
				album.getName(),
				album.getType(),
				album.getDescription(),
				album.getStartDate(),
				album.getEndDate(),
				photos.findByAlbumsId(album.getId(), PhotoService.ALBUM_ORDER).stream()
						.map(ShareService::toDto)
						.toList(),
				places);
	}

	private Album findShared(String token) {
		if (token == null || token.length() < 20) {
			throw notFound();
		}
		return albums.findByShareToken(token).orElseThrow(ShareService::notFound);
	}

	/** Immer dieselbe Antwort, egal ob Link ungültig oder beendet: verrät nichts über existierende Alben. */
	private static ResponseStatusException notFound() {
		return new ResponseStatusException(HttpStatus.NOT_FOUND, "Dieser Link ist ungültig oder die Freigabe wurde beendet");
	}

	private static PublicPhotoDto toDto(Photo p) {
		return new PublicPhotoDto(
				p.getId(),
				p.getDescription(),
				p.getTakenAt(),
				p.getWidth(),
				p.getHeight(),
				p.isVideo(),
				p.getDurationSeconds(),
				p.getComments().stream().map(PhotoService::toDto).toList());
	}
}
