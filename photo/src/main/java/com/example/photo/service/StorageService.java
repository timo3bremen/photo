package com.example.photo.service;

import java.awt.image.BufferedImage;
import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;

import net.coobird.thumbnailator.Thumbnails;

/**
 * Bilddateien auf der Festplatte:
 * {@code <upload-dir>/originals/<key>} und {@code <upload-dir>/thumbs/<key>.jpg}.
 * Die Keys erzeugt die App selbst (UUID), Benutzereingaben landen nie im Pfad.
 */
@Service
public class StorageService {

	private static final Logger log = LoggerFactory.getLogger(StorageService.class);
	/**
	 * Vorschaubilder werden auf diese Höhe skaliert (Breite passend, max. {@link #THUMBNAIL_MAX_WIDTH}).
	 * Das Raster zeigt Bilder ungeschnitten in Zeilen gleicher Höhe; 720 px reichen auch für
	 * hochauflösende Displays. Bis Ende 2026 waren es max. 600×600 (siehe {@link ThumbnailUpgrader}).
	 */
	public static final int THUMBNAIL_HEIGHT = 720;
	public static final int THUMBNAIL_MAX_WIDTH = 2400;

	private final Path originals;
	private final Path thumbs;

	public StorageService(@Value("${app.upload-dir}") String uploadDir) throws IOException {
		Path root = Path.of(uploadDir).toAbsolutePath().normalize();
		this.originals = Files.createDirectories(root.resolve("originals"));
		this.thumbs = Files.createDirectories(root.resolve("thumbs"));
		log.info("Upload-Verzeichnis: {}", root);
	}

	public Path original(String key) {
		return originals.resolve(key);
	}

	public Path thumbnail(String key) {
		return thumbs.resolve(key + ".jpg");
	}

	public void saveOriginal(MultipartFile file, String key) throws IOException {
		file.transferTo(original(key));
	}

	/**
	 * Erzeugt ein Vorschaubild (720 px hoch, EXIF-Drehung berücksichtigt).
	 * Bei Formaten, die Java nicht lesen kann (z. B. WebP), wird kein Vorschaubild
	 * erzeugt; dann wird das Original ausgeliefert.
	 */
	public boolean createThumbnail(String key) {
		try {
			Thumbnails.of(original(key).toFile())
					.size(THUMBNAIL_MAX_WIDTH, THUMBNAIL_HEIGHT)
					.imageType(BufferedImage.TYPE_INT_RGB)
					.outputFormat("jpg")
					.outputQuality(0.85)
					.toFile(thumbnail(key).toFile());
			return true;
		} catch (IOException | RuntimeException e) {
			log.warn("Kein Vorschaubild für {}: {}", key, e.getMessage());
			return false;
		}
	}

	public void delete(String key) {
		try {
			Files.deleteIfExists(original(key));
			Files.deleteIfExists(thumbnail(key));
		} catch (IOException e) {
			log.warn("Datei {} konnte nicht gelöscht werden: {}", key, e.getMessage());
		}
	}
}
