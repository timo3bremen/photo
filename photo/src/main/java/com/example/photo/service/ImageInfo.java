package com.example.photo.service;

import java.nio.file.Path;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.time.format.DateTimeParseException;
import java.util.Iterator;

import javax.imageio.ImageIO;
import javax.imageio.ImageReader;
import javax.imageio.stream.ImageInputStream;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;

import com.drew.imaging.ImageMetadataReader;
import com.drew.lang.GeoLocation;
import com.drew.metadata.Metadata;
import com.drew.metadata.exif.ExifIFD0Directory;
import com.drew.metadata.exif.ExifSubIFDDirectory;
import com.drew.metadata.exif.GpsDirectory;

/** Aus der Bilddatei gelesene Metadaten. Alle Felder können null sein. */
public record ImageInfo(LocalDateTime takenAt, Double latitude, Double longitude, Integer width, Integer height) {

	private static final Logger log = LoggerFactory.getLogger(ImageInfo.class);
	private static final DateTimeFormatter EXIF_DATE = DateTimeFormatter.ofPattern("yyyy:MM:dd HH:mm:ss");

	public static ImageInfo read(Path file) {
		LocalDateTime takenAt = null;
		Double latitude = null;
		Double longitude = null;
		Integer orientation = null;

		try {
			Metadata metadata = ImageMetadataReader.readMetadata(file.toFile());

			ExifSubIFDDirectory exif = metadata.getFirstDirectoryOfType(ExifSubIFDDirectory.class);
			if (exif != null) {
				takenAt = parseExifDate(exif.getString(ExifSubIFDDirectory.TAG_DATETIME_ORIGINAL));
			}

			GpsDirectory gps = metadata.getFirstDirectoryOfType(GpsDirectory.class);
			if (gps != null) {
				GeoLocation location = gps.getGeoLocation();
				if (location != null && !location.isZero()) {
					latitude = location.getLatitude();
					longitude = location.getLongitude();
				}
			}

			ExifIFD0Directory ifd0 = metadata.getFirstDirectoryOfType(ExifIFD0Directory.class);
			if (ifd0 != null) {
				orientation = ifd0.getInteger(ExifIFD0Directory.TAG_ORIENTATION);
			}
		} catch (Exception e) {
			log.debug("Keine EXIF-Daten in {}: {}", file.getFileName(), e.getMessage());
		}

		Integer width = null;
		Integer height = null;
		try (ImageInputStream in = ImageIO.createImageInputStream(file.toFile())) {
			Iterator<ImageReader> readers = in == null ? null : ImageIO.getImageReaders(in);
			if (readers != null && readers.hasNext()) {
				ImageReader reader = readers.next();
				try {
					reader.setInput(in);
					width = reader.getWidth(0);
					height = reader.getHeight(0);
				} finally {
					reader.dispose();
				}
			}
		} catch (Exception e) {
			log.debug("Bildgröße von {} unbekannt: {}", file.getFileName(), e.getMessage());
		}

		// EXIF-Orientierung 5–8: Bild ist um 90° gedreht, Breite und Höhe tauschen.
		if (orientation != null && orientation >= 5 && width != null && height != null) {
			int tmp = width;
			width = height;
			height = tmp;
		}

		return new ImageInfo(takenAt, latitude, longitude, width, height);
	}

	private static LocalDateTime parseExifDate(String value) {
		if (value == null || value.isBlank()) {
			return null;
		}
		try {
			return LocalDateTime.parse(value.trim(), EXIF_DATE);
		} catch (DateTimeParseException e) {
			return null;
		}
	}
}
