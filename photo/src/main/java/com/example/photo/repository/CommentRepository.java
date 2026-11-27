package com.example.photo.repository;

import java.util.List;

import org.springframework.data.jpa.repository.JpaRepository;

import com.example.photo.model.Comment;

public interface CommentRepository extends JpaRepository<Comment, Long> {

	List<Comment> findByPhotoIdOrderByCreatedAtAsc(Long photoId);
}
