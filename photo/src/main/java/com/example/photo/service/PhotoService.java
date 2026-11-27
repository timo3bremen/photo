package com.example.photo.service;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.Comparator;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import org.springframework.data.domain.Sort;
import org.springframework.data.domain.Sort.Order;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.server.ResponseStatusException;

import com.example.photo.model.Album;
import com.example.photo.model.Comment;
import com.example.photo.model.Photo;
import com.example.photo.repository.AlbumRepository;
import com.example.photo.repository.CommentRepository;
import com.example.photo.repository.PhotoRepository;
import com.example.photo.web.dto.Dtos.AlbumRef;
import com.example.photo.web.dto.Dtos.CommentDto;
import com.example.photo.web.dto.Dtos.PhotoDto;
import com.example.photo.web.dto.Dtos.PhotoUpdateRequest;

@Service
@Transactional
public class PhotoService {

	/** Erlaubte Bildformate und die Dateiendung, unter der sie gespeichert werden. */
	private static final Map<String, String> ALLOWED_TYPES = Map.of(
			"image/jpeg", ".jpg",
			"image/png", ".png",
			"image/webp", ".webp",
			"image/gif", ".gif");

	private static final Sort ALBUM_ORDER = Sort.by(Order.asc("takenAt").nullsLast(), Order.asc("id"));
	private static final Sort NEWEST_FIRST = Sort.by(Order.desc("takenAt").nullsLast(), Order.desc("id"));

	public record StoredFile(Path path, String contentType, String filename) {
	}

	private final PhotoRepository photos;
	private final AlbumRepository albums;
	private final CommentRepository comments;
	private final StorageService storage;

	public PhotoService(PhotoRepository photos, AlbumRepository albums, CommentRepository comments,
			StorageService storage) {
		this.photos = photos;
		this.albums = albums;
		this.comments = comments;
		this.storage = storage;
	}

	// ---------- Fotos ----------

	@Transactional(readOnly = true)
	public List<PhotoDto> list(Long albumId, boolean unsortedOnly) {
		List<Photo> result;
		if (albumId != null) {
			if (!albums.existsById(albumId)) {
				throw new NotFoundException("Album", albumId);
			}
			result = photos.findByAlbumsId(albumId, ALBUM_ORDER);
		} else if (unsortedOnly) {
			result = photos.findByAlbumsIsEmpty(NEWEST_FIRST);
		} else {
			result = photos.findAll(NEWEST_FIRST);
		}
		return result.stream().map(PhotoService::toDto).toList();
	}

	@Transactional(readOnly = true)
	public PhotoDto get(Long id) {
		return toDto(find(id));
	}

	public PhotoDto upload(MultipartFile file, Long albumId) {
		if (file == null || file.isEmpty()) {
			throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Keine Datei übermittelt");
		}
		String contentType = file.getContentType() == null ? "" : file.getContentType().toLowerCase();
		String extension = ALLOWED_TYPES.get(contentType);
		if (extension == null) {
			throw new ResponseStatusException(HttpStatus.UNSUPPORTED_MEDIA_TYPE,
					"Nur JPEG, PNG, WebP und GIF werden unterstützt");
		}
		Album album = albumId == null ? null
				: albums.findById(albumId).orElseThrow(() -> new NotFoundException("Album", albumId));

		String key = UUID.randomUUID() + extension;
		try {
			storage.saveOriginal(file, key);
		} catch (IOException e) {
			throw new ResponseStatusException(HttpStatus.INTERNAL_SERVER_ERROR, "Datei konnte nicht gespeichert werden", e);
		}

		try {
			ImageInfo info = ImageInfo.read(storage.original(key));
			storage.createThumbnail(key);

			Photo photo = new Photo();
			photo.setStorageKey(key);
			photo.setOriginalFilename(truncate(file.getOriginalFilename(), 255));
			photo.setContentType(contentType);
			photo.setSizeBytes(file.getSize());
			photo.setWidth(info.width());
			photo.setHeight(info.height());
			photo.setTakenAt(info.takenAt());
			photo.setLatitude(info.latitude());
			photo.setLongitude(info.longitude());
			if (album != null) {
				photo.getAlbums().add(album);
			}
			return toDto(photos.saveAndFlush(photo));
		} catch (RuntimeException e) {
			storage.delete(key);
			throw e;
		}
	}

	public PhotoDto update(Long id, PhotoUpdateRequest request) {
		Photo photo = find(id);
		if (request.description() != null) {
			photo.setDescription(AlbumService.blankToNull(request.description()));
		}
		if (request.albumIds() != null) {
			List<Album> found = albums.findAllById(request.albumIds());
			if (found.size() != request.albumIds().size()) {
				throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Unbekanntes Album");
			}
			photo.setAlbums(new HashSet<>(found));
		}
		return toDto(photo);
	}

	public void delete(Long id) {
		Photo photo = find(id);
		String key = photo.getStorageKey();
		photos.delete(photo);
		photos.flush();
		storage.delete(key);
	}

	@Transactional(readOnly = true)
	public StoredFile original(Long id) {
		Photo photo = find(id);
		return new StoredFile(storage.original(photo.getStorageKey()), photo.getContentType(),
				photo.getOriginalFilename());
	}

	/** Vorschaubild, oder das Original, falls keins erzeugt werden konnte. */
	@Transactional(readOnly = true)
	public StoredFile thumbnail(Long id) {
		Photo photo = find(id);
		Path thumb = storage.thumbnail(photo.getStorageKey());
		if (Files.exists(thumb)) {
			return new StoredFile(thumb, "image/jpeg", null);
		}
		return new StoredFile(storage.original(photo.getStorageKey()), photo.getContentType(), null);
	}

	// ---------- Kommentare ----------

	@Transactional(readOnly = true)
	public List<CommentDto> comments(Long photoId) {
		return find(photoId).getComments().stream().map(PhotoService::toDto).toList();
	}

	public CommentDto addComment(Long photoId, String author, String text) {
		Photo photo = find(photoId);
		Comment comment = new Comment();
		comment.setPhoto(photo);
		comment.setAuthor(author);
		comment.setText(text.trim());
		photo.getComments().add(comment);
		return toDto(comments.saveAndFlush(comment));
	}

	/** Nur der Verfasser darf seinen Kommentar löschen. */
	public void deleteComment(Long commentId, String user) {
		Comment comment = comments.findById(commentId)
				.orElseThrow(() -> new NotFoundException("Kommentar", commentId));
		if (!user.equals(comment.getAuthor())) {
			throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Nur eigene Kommentare können gelöscht werden");
		}
		comment.getPhoto().getComments().remove(comment);
		comments.delete(comment);
	}

	// ---------- Hilfsmethoden ----------

	private Photo find(Long id) {
		return photos.findById(id).orElseThrow(() -> new NotFoundException("Foto", id));
	}

	private static PhotoDto toDto(Photo p) {
		List<AlbumRef> albumRefs = p.getAlbums().stream()
				.sorted(Comparator.comparing(Album::getName, String.CASE_INSENSITIVE_ORDER))
				.map(a -> new AlbumRef(a.getId(), a.getName(), a.getType()))
				.toList();
		return new PhotoDto(
				p.getId(),
				p.getOriginalFilename(),
				p.getContentType(),
				p.getSizeBytes(),
				p.getWidth(),
				p.getHeight(),
				p.getDescription(),
				p.getTakenAt(),
				p.getLatitude(),
				p.getLongitude(),
				p.getUploadedAt(),
				albumRefs,
				p.getComments().size());
	}

	private static CommentDto toDto(Comment c) {
		return new CommentDto(c.getId(), c.getAuthor(), c.getText(), c.getCreatedAt());
	}

	private static String truncate(String s, int max) {
		if (s == null) {
			return null;
		}
		return s.length() <= max ? s : s.substring(0, max);
	}
}
