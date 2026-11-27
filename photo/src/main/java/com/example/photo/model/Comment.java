package com.example.photo.model;

import java.time.Instant;

import org.hibernate.annotations.CreationTimestamp;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

/** Kommentar zu einem Foto. */
@Entity
@Table(name = "photo_comment")
@Getter
@Setter
@NoArgsConstructor
public class Comment {

	@Id
	@GeneratedValue(strategy = GenerationType.IDENTITY)
	private Long id;

	@ManyToOne(fetch = FetchType.LAZY, optional = false)
	@JoinColumn(name = "photo_id", nullable = false)
	private Photo photo;

	@Size(max = 100)
	@Column(length = 100)
	private String author;

	@NotBlank
	@Size(max = 5000)
	@Column(nullable = false, columnDefinition = "text")
	private String text;

	@CreationTimestamp
	@Column(nullable = false, updatable = false)
	private Instant createdAt;
}
