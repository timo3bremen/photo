package com.example.photo.repository;

import java.util.Collection;
import java.util.List;
import java.util.Optional;

import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.transaction.annotation.Transactional;

import com.example.photo.model.Photo;

public interface PhotoRepository extends JpaRepository<Photo, Long> {

	List<Photo> findByAlbumsId(Long albumId, Sort sort);

	List<Photo> findByAlbumsIsEmpty(Sort sort);

	long countByAlbumsId(Long albumId);

	boolean existsByIdAndAlbumsId(Long id, Long albumId);

	boolean existsByIdAndAlbumsIdIn(Long id, Collection<Long> albumIds);

	Optional<Photo> findFirstByAlbumsIdOrderByTakenAtAscIdAsc(Long albumId);

	/** Fotos mit GPS, deren Ort noch nicht nachgeschlagen wurde. */
	List<Photo> findTop50ByLatitudeIsNotNullAndLongitudeIsNotNullAndPlaceResolvedIsNullOrderByIdAsc();

	@Transactional
	@Modifying
	@Query("update Photo p set p.placeName = :placeName, p.placeResolved = true where p.id = :id")
	void setPlace(@Param("id") Long id, @Param("placeName") String placeName);
}
