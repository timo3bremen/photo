package com.example.photo.repository;

import java.util.List;
import java.util.Optional;

import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.repository.JpaRepository;

import com.example.photo.model.Photo;

public interface PhotoRepository extends JpaRepository<Photo, Long> {

	List<Photo> findByAlbumsId(Long albumId, Sort sort);

	List<Photo> findByAlbumsIsEmpty(Sort sort);

	long countByAlbumsId(Long albumId);

	boolean existsByIdAndAlbumsId(Long id, Long albumId);

	Optional<Photo> findFirstByAlbumsIdOrderByTakenAtAscIdAsc(Long albumId);
}
