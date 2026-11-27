package com.example.photo.model;

import java.time.Instant;
import java.time.LocalDate;

import org.hibernate.annotations.CreationTimestamp;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

/** Ordner, Urlaub oder Ort, in den Fotos einsortiert werden. */
@Entity
@Table(name = "album")
@Getter
@Setter
@NoArgsConstructor
public class Album {

	@Id
	@GeneratedValue(strategy = GenerationType.IDENTITY)
	private Long id;

	@NotBlank
	@Size(max = 200)
	@Column(nullable = false, length = 200)
	private String name;

	@NotNull
	@Enumerated(EnumType.STRING)
	@Column(nullable = false, length = 20)
	private AlbumType type;

	@Column(columnDefinition = "text")
	private String description;

	/** Übergeordneter Ordner; null = oberste Ebene. */
	@ManyToOne(fetch = FetchType.LAZY)
	@JoinColumn(name = "parent_id")
	private Album parent;

	/** Zeitraum, vor allem für Urlaube. */
	private LocalDate startDate;
	private LocalDate endDate;

	/** Geheimer Schlüssel für den öffentlichen Nur-Lese-Link; null = nicht freigegeben. */
	@Column(unique = true, length = 64)
	private String shareToken;

	@CreationTimestamp
	@Column(nullable = false, updatable = false)
	private Instant createdAt;
}
