package com.example.photo.service;

import java.nio.file.Files;
import java.nio.file.Path;
import java.util.Iterator;

import javax.imageio.ImageIO;
import javax.imageio.ImageReader;
import javax.imageio.stream.ImageInputStream;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.context.event.ApplicationReadyEvent;
import org.springframework.context.event.EventListener;
import org.springframework.stereotype.Component;

import com.example.photo.model.Photo;
import com.example.photo.repository.PhotoRepository;

/**
 * Erzeugt nach dem Start im Hintergrund alte, zu kleine Vorschaubilder (max. 600×600)
 * in der neuen Größe neu. Läuft nur einmal pro Foto: Danach ist das Vorschaubild groß
 * genug bzw. so groß wie das Original.
 */
@Component
public class ThumbnailUpgrader {

	private static final Logger log = LoggerFactory.getLogger(ThumbnailUpgrader.class);
	private static final int OLD_SIZE = 600;

	private final PhotoRepository photos;
	private final StorageService storage;
	private final VideoService videos;

	public ThumbnailUpgrader(PhotoRepository photos, StorageService storage, VideoService videos) {
		this.photos = photos;
		this.storage = storage;
		this.videos = videos;
	}

	@EventListener(ApplicationReadyEvent.class)
	public void start() {
		Thread.ofVirtual().name("thumbnail-upgrade").start(this::upgradeAll);
	}

	void upgradeAll() {
		int upgraded = 0;
		try {
			for (Photo photo : photos.findAll()) {
				if (needsUpgrade(photo)) {
					String key = photo.getStorageKey();
					boolean ok = photo.isVideo()
							? videos.createThumbnail(storage.original(key), storage.thumbnail(key))
							: storage.createThumbnail(key);
					if (ok) {
						upgraded++;
					}
				}
			}
		} catch (RuntimeException e) {
			log.warn("Vorschaubilder neu erzeugen abgebrochen: {}", e.getMessage());
		}
		if (upgraded > 0) {
			log.info("{} Vorschaubilder in neuer Größe erzeugt", upgraded);
		}
	}

	/** Altes Vorschaubild (≤ 600×600), obwohl das Original größer ist. */
	private boolean needsUpgrade(Photo photo) {
		if (photo.getWidth() == null || photo.getHeight() == null) {
			return false;
		}
		Path thumb = storage.thumbnail(photo.getStorageKey());
		if (!Files.exists(thumb)) {
			return false;
		}
		int[] size = imageSize(thumb);
		if (size == null || size[0] > OLD_SIZE || size[1] > OLD_SIZE) {
			return false;
		}
		return photo.getHeight() > size[1] && size[1] < StorageService.THUMBNAIL_HEIGHT;
	}

	private static int[] imageSize(Path file) {
		try (ImageInputStream in = ImageIO.createImageInputStream(file.toFile())) {
			Iterator<ImageReader> readers = in == null ? null : ImageIO.getImageReaders(in);
			if (readers == null || !readers.hasNext()) {
				return null;
			}
			ImageReader reader = readers.next();
			try {
				reader.setInput(in);
				return new int[] { reader.getWidth(0), reader.getHeight(0) };
			} finally {
				reader.dispose();
			}
		} catch (Exception e) {
			return null;
		}
	}
}
