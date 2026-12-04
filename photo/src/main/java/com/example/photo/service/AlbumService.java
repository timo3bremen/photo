package com.example.photo.service;

import java.security.SecureRandom;
import java.util.Base64;
import java.util.HashSet;
import java.util.List;
import java.util.Set;

import org.springframework.data.domain.Sort;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import com.example.photo.model.Album;
import com.example.photo.model.AlbumType;
import com.example.photo.repository.AlbumRepository;
import com.example.photo.repository.PhotoRepository;
import com.example.photo.web.dto.Dtos.AlbumDto;
import com.example.photo.web.dto.Dtos.AlbumRequest;

@Service
@Transactional
public class AlbumService {

	private static final SecureRandom RANDOM = new SecureRandom();

	private final AlbumRepository albums;
	private final PhotoRepository photos;

	public AlbumService(AlbumRepository albums, PhotoRepository photos) {
		this.albums = albums;
		this.photos = photos;
	}

	@Transactional(readOnly = true)
	public List<AlbumDto> list(AlbumType type) {
		return albums.findAll(Sort.by("name")).stream()
				.filter(a -> type == null || a.getType() == type)
				.map(this::toDto)
				.toList();
	}

	@Transactional(readOnly = true)
	public AlbumDto get(Long id) {
		return toDto(find(id));
	}

	public AlbumDto create(AlbumRequest request) {
		Album album = new Album();
		apply(album, request);
		return toDto(albums.save(album));
	}

	public AlbumDto update(Long id, AlbumRequest request) {
		Album album = find(id);
		apply(album, request);
		return toDto(album);
	}

	/** Löscht das Album. Die Fotos bleiben erhalten, Unterordner wandern auf die oberste Ebene. */
	public void delete(Long id) {
		Album album = find(id);
		albums.detachChildren(id);
		albums.findByPlacesId(id).forEach(trip -> trip.getPlaces().remove(album));
		photos.findByAlbumsId(id, Sort.unsorted()).forEach(p -> p.getAlbums().remove(album));
		albums.delete(album);
	}

	/** Legt fest, welche Orte zu einem Urlaub gehören (ersetzt die bisherige Auswahl). */
	public AlbumDto setPlaces(Long tripId, Set<Long> placeIds) {
		Album trip = find(tripId);
		if (trip.getType() != AlbumType.TRIP) {
			throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Orte können nur einem Urlaub zugeordnet werden");
		}
		Set<Album> places = new HashSet<>();
		for (Long placeId : placeIds) {
			Album place = find(placeId);
			if (place.getType() != AlbumType.PLACE) {
				throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "„" + place.getName() + "“ ist kein Ort");
			}
			places.add(place);
		}
		trip.getPlaces().clear();
		trip.getPlaces().addAll(places);
		return toDto(trip);
	}

	/** Erstellt einen Freigabe-Link (oder liefert den bestehenden). */
	public AlbumDto share(Long id) {
		Album album = find(id);
		if (album.getShareToken() == null) {
			byte[] bytes = new byte[32];
			RANDOM.nextBytes(bytes);
			album.setShareToken(Base64.getUrlEncoder().withoutPadding().encodeToString(bytes));
		}
		return toDto(album);
	}

	/** Beendet die Freigabe: Der bisherige Link funktioniert danach nicht mehr. */
	public void unshare(Long id) {
		find(id).setShareToken(null);
	}

	Album find(Long id) {
		return albums.findById(id).orElseThrow(() -> new NotFoundException("Album", id));
	}

	private void apply(Album album, AlbumRequest request) {
		if (request.startDate() != null && request.endDate() != null
				&& request.endDate().isBefore(request.startDate())) {
			throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Enddatum liegt vor dem Startdatum");
		}
		album.setName(request.name().trim());
		// Art geändert: Zuordnung Urlaub ↔ Ort passt nicht mehr
		if (album.getId() != null && album.getType() != request.type()) {
			if (album.getType() == AlbumType.TRIP) {
				album.getPlaces().clear();
			}
			if (album.getType() == AlbumType.PLACE) {
				albums.findByPlacesId(album.getId()).forEach(trip -> trip.getPlaces().remove(album));
			}
		}
		album.setType(request.type());
		album.setDescription(blankToNull(request.description()));
		album.setStartDate(request.startDate());
		album.setEndDate(request.endDate());
		album.setParent(request.parentId() == null ? null : validParent(album, request.parentId()));
	}

	private Album validParent(Album album, Long parentId) {
		Album parent = find(parentId);
		for (Album a = parent; a != null; a = a.getParent()) {
			if (album.getId() != null && album.getId().equals(a.getId())) {
				throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
						"Ein Ordner kann nicht in sich selbst oder einem seiner Unterordner liegen");
			}
		}
		return parent;
	}

	private AlbumDto toDto(Album a) {
		Long coverId = photos.findFirstByAlbumsIdOrderByTakenAtAscIdAsc(a.getId())
				.map(p -> p.getId())
				.orElse(null);
		return new AlbumDto(
				a.getId(),
				a.getName(),
				a.getType(),
				a.getDescription(),
				a.getParent() == null ? null : a.getParent().getId(),
				a.getStartDate(),
				a.getEndDate(),
				photos.countByAlbumsId(a.getId()),
				coverId,
				a.getShareToken(),
				a.getPlaces().stream().map(Album::getId).sorted().toList(),
				a.getCreatedAt());
	}

	static String blankToNull(String s) {
		return s == null || s.isBlank() ? null : s.trim();
	}
}
