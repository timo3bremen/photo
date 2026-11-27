package com.example.photo.repository;

import java.util.List;

import org.springframework.data.jpa.repository.JpaRepository;

import com.example.photo.model.Photo;

public interface PhotoRepository extends JpaRepository<Photo, Long> {

	List<Photo> findByAlbumsIdOrderByTakenAtAsc(Long albumId);
}
