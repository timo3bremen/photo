package com.example.photo.repository;

import java.util.List;

import org.springframework.data.jpa.repository.JpaRepository;

import com.example.photo.model.Album;
import com.example.photo.model.AlbumType;

public interface AlbumRepository extends JpaRepository<Album, Long> {

	List<Album> findByTypeOrderByNameAsc(AlbumType type);

	List<Album> findByParentIdOrderByNameAsc(Long parentId);

	List<Album> findByParentIsNullOrderByNameAsc();
}
