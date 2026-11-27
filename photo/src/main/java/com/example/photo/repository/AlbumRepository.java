package com.example.photo.repository;

import java.util.Optional;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import com.example.photo.model.Album;

public interface AlbumRepository extends JpaRepository<Album, Long> {

	Optional<Album> findByShareToken(String shareToken);

	@Modifying
	@Query("update Album a set a.parent = null where a.parent.id = :id")
	void detachChildren(@Param("id") Long id);
}
