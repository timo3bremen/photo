package com.example.photo.model;

import java.time.Instant;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Set;

import org.hibernate.annotations.CreationTimestamp;

import jakarta.persistence.CascadeType;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.JoinTable;
import jakarta.persistence.ManyToMany;
import jakarta.persistence.OneToMany;
import jakarta.persistence.OrderBy;
import jakarta.persistence.Table;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

/**
 * Ein Foto oder Video (erkennbar am {@link #contentType}). Die Datei liegt auf der Festplatte des Servers, hier stehen nur
 * Verweis und Metadaten.
 */
@Entity
@Table(name = "photo")
@Getter
@Setter
@NoArgsConstructor
public class Photo {

	@Id
	@GeneratedValue(strategy = GenerationType.IDENTITY)
	private Long id;

	/** Dateiname im Upload-Verzeichnis, z. B. "3f2c…-a1.jpg". */
	@Column(nullable = false, unique = true, length = 100)
	private String storageKey;

	@Column(length = 255)
	private String originalFilename;

	@Column(nullable = false, length = 100)
	private String contentType;

	private long sizeBytes;

	private Integer width;
	private Integer height;

	/** Nur bei Videos: Länge in Sekunden. */
	private Double durationSeconds;

	@Column(columnDefinition = "text")
	private String description;

	/** Aufnahmezeitpunkt aus den EXIF-Daten (ohne Zeitzone, wie die Kamera ihn speichert). */
	private LocalDateTime takenAt;

	/** GPS-Koordinaten aus den EXIF-Daten, falls vorhanden. */
	private Double latitude;
	private Double longitude;

	/** Ortsname zu den GPS-Koordinaten, z. B. "Trastevere, Rom, Italien" (siehe GeocodingJob). */
	@Column(length = 300)
	private String placeName;

	/**
	 * true = Ort wurde nachgeschlagen (placeName kann trotzdem null sein, z. B. auf dem Meer).
	 * Bewusst Boolean statt boolean: Hibernate legt die Spalte nachträglich an, bestehende
	 * Zeilen haben dann NULL.
	 */
	private Boolean placeResolved;

	@CreationTimestamp
	@Column(nullable = false, updatable = false)
	private Instant uploadedAt;

	/** Ein Foto kann gleichzeitig in einem Ordner, einem Urlaub und einem Ort liegen. */
	@ManyToMany
	@JoinTable(name = "photo_album",
			joinColumns = @JoinColumn(name = "photo_id"),
			inverseJoinColumns = @JoinColumn(name = "album_id"))
	private Set<Album> albums = new HashSet<>();

	@OneToMany(mappedBy = "photo", cascade = CascadeType.ALL, orphanRemoval = true)
	@OrderBy("createdAt ASC")
	private List<Comment> comments = new ArrayList<>();

	public boolean isVideo() {
		return contentType != null && contentType.startsWith("video/");
	}
}
