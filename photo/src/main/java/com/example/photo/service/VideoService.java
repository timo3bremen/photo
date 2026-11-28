package com.example.photo.service;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.Duration;
import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicBoolean;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

/**
 * Metadaten und Vorschaubilder für Videos über ffprobe/ffmpeg (im Docker-Image installiert).
 * Fehlt ffmpeg (z. B. lokal unter Windows), funktioniert der Upload trotzdem, nur ohne
 * Vorschaubild und Metadaten.
 */
@Service
public class VideoService {

	private static final Logger log = LoggerFactory.getLogger(VideoService.class);
	private static final Duration TIMEOUT = Duration.ofSeconds(90);

	private final String ffmpeg;
	private final String ffprobe;
	private final AtomicBoolean missingLogged = new AtomicBoolean();

	public VideoService(@Value("${app.ffmpeg:ffmpeg}") String ffmpeg, @Value("${app.ffprobe:ffprobe}") String ffprobe) {
		this.ffmpeg = ffmpeg;
		this.ffprobe = ffprobe;
	}

	public VideoInfo probe(Path video) {
		String output = run(List.of(ffprobe, "-v", "error", "-select_streams", "v:0",
				"-show_streams", "-show_format", "-of", "default=noprint_wrappers=1",
				video.toString()));
		return output == null ? VideoInfo.EMPTY : VideoInfo.parseFfprobe(output);
	}

	/** Standbild nach 1 Sekunde (bei sehr kurzen Videos das erste Bild), 720 px hoch, als JPEG. */
	public boolean createThumbnail(Path video, Path target) {
		for (String position : new String[] { "1", "0" }) {
			List<String> cmd = new ArrayList<>(List.of(ffmpeg, "-nostdin", "-v", "error", "-y",
					"-ss", position, "-i", video.toString(),
					"-frames:v", "1", "-update", "1",
					"-vf", "scale=" + StorageService.THUMBNAIL_MAX_WIDTH + ":" + StorageService.THUMBNAIL_HEIGHT
							+ ":force_original_aspect_ratio=decrease:force_divisible_by=2",
					"-q:v", "4", target.toString()));
			if (run(cmd) != null && isNonEmpty(target)) {
				return true;
			}
		}
		log.warn("Kein Vorschaubild für Video {}", video.getFileName());
		return false;
	}

	/** Führt das Programm aus und liefert stdout, oder null bei Fehler/Zeitüberschreitung. */
	private String run(List<String> cmd) {
		Process process;
		try {
			process = new ProcessBuilder(cmd).redirectError(ProcessBuilder.Redirect.DISCARD).start();
		} catch (IOException e) {
			if (missingLogged.compareAndSet(false, true)) {
				log.warn("{} nicht gefunden – Videos bekommen keine Vorschaubilder/Metadaten: {}", cmd.get(0),
						e.getMessage());
			}
			return null;
		}
		try {
			process.getOutputStream().close(); // kein stdin
			CompletableFuture<String> stdout = CompletableFuture.supplyAsync(() -> {
				try {
					return new String(process.getInputStream().readAllBytes(), StandardCharsets.UTF_8);
				} catch (IOException e) {
					return "";
				}
			});
			if (!process.waitFor(TIMEOUT.toSeconds(), TimeUnit.SECONDS)) {
				process.destroyForcibly();
				log.warn("{} hat zu lange gebraucht und wurde abgebrochen", cmd.get(0));
				return null;
			}
			String out = stdout.get(5, TimeUnit.SECONDS);
			return process.exitValue() == 0 ? out : null;
		} catch (InterruptedException e) {
			Thread.currentThread().interrupt();
			process.destroyForcibly();
			return null;
		} catch (Exception e) {
			process.destroyForcibly();
			log.warn("{} fehlgeschlagen: {}", cmd.get(0), e.getMessage());
			return null;
		}
	}

	private static boolean isNonEmpty(Path file) {
		try {
			return Files.exists(file) && Files.size(file) > 0;
		} catch (IOException e) {
			return false;
		}
	}
}
