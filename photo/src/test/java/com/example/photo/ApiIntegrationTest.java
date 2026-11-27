package com.example.photo;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.awt.image.BufferedImage;
import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.util.List;
import java.util.Map;

import javax.imageio.ImageIO;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.core.ParameterizedTypeReference;
import org.springframework.core.io.ByteArrayResource;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ContentDisposition;
import org.springframework.http.HttpEntity;
import org.springframework.util.LinkedMultiValueMap;
import org.springframework.util.MultiValueMap;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.web.client.HttpClientErrorException;
import org.springframework.web.client.RestClient;

@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
@ActiveProfiles("test")
class ApiIntegrationTest {

	private static final ParameterizedTypeReference<Map<String, Object>> MAP = new ParameterizedTypeReference<>() {
	};

	private static final ParameterizedTypeReference<List<Map<String, Object>>> LIST = new ParameterizedTypeReference<>() {
	};

	@Value("${local.server.port}")
	int port;

	RestClient client;

	@BeforeEach
	void setUp() {
		client = RestClient.builder().baseUrl("http://localhost:" + port).build();
	}

	@Test
	void healthIsPublic() {
		Map<String, Object> health = client.get().uri("/api/health").retrieve().body(MAP);
		assertThat(health).containsEntry("status", "ok");
	}

	@Test
	void apiRequiresLogin() {
		assertThatThrownBy(() -> client.get().uri("/api/albums").retrieve().toBodilessEntity())
				.isInstanceOfSatisfying(HttpClientErrorException.class,
						e -> assertThat(e.getStatusCode()).isEqualTo(HttpStatus.UNAUTHORIZED));
	}

	@Test
	void wrongPasswordIsRejected() {
		assertThatThrownBy(() -> client.post().uri("/api/auth/login")
				.contentType(MediaType.APPLICATION_JSON)
				.body(Map.of("username", "tester", "password", "falsch"))
				.retrieve().toBodilessEntity())
				.isInstanceOfSatisfying(HttpClientErrorException.class,
						e -> assertThat(e.getStatusCode()).isEqualTo(HttpStatus.UNAUTHORIZED));
	}

	@Test
	void albumUploadCommentFlow() throws Exception {
		String token = login("tester", "test-passwort");
		String anna = login("anna", "anna-passwort");

		Map<String, Object> me = client.get().uri("/api/auth/me").header(HttpHeaders.AUTHORIZATION, bearer(token))
				.retrieve().body(MAP);
		assertThat(me).containsEntry("username", "tester");

		// Album anlegen
		Map<String, Object> album = client.post().uri("/api/albums").header(HttpHeaders.AUTHORIZATION, bearer(token))
				.contentType(MediaType.APPLICATION_JSON)
				.body(Map.of("name", "Italien 2025", "type", "TRIP", "startDate", "2025-06-01", "endDate", "2025-06-14"))
				.retrieve().body(MAP);
		long albumId = id(album);
		assertThat(album).containsEntry("type", "TRIP").containsEntry("photoCount", 0);

		// Foto hochladen

		MultiValueMap<String, Object> parts = filePart(jpeg(1200, 800), MediaType.IMAGE_JPEG, "rom.jpg");
		Map<String, Object> photo = client.post().uri("/api/photos?albumId={id}", albumId)
				.header(HttpHeaders.AUTHORIZATION, bearer(token))
				.contentType(MediaType.MULTIPART_FORM_DATA)
				.body(parts)
				.retrieve().body(MAP);
		long photoId = id(photo);
		assertThat(photo).containsEntry("width", 1200).containsEntry("height", 800)
				.containsEntry("originalFilename", "rom.jpg");

		// Album zeigt das Foto
		List<Map<String, Object>> inAlbum = client.get().uri("/api/albums/{id}/photos", albumId)
				.header(HttpHeaders.AUTHORIZATION, bearer(token)).retrieve().body(LIST);
		assertThat(inAlbum).hasSize(1);
		Map<String, Object> albumAfter = client.get().uri("/api/albums/{id}", albumId)
				.header(HttpHeaders.AUTHORIZATION, bearer(token)).retrieve().body(MAP);
		assertThat(albumAfter).containsEntry("photoCount", 1);
		assertThat(((Number) albumAfter.get("coverPhotoId")).longValue()).isEqualTo(photoId);

		// Vorschaubild per access_token (wie in einem img-Tag)
		byte[] thumb = client.get().uri("/api/photos/{id}/thumbnail?access_token={t}", photoId, token)
				.retrieve().body(byte[].class);
		BufferedImage thumbImage = ImageIO.read(new ByteArrayInputStream(thumb));
		assertThat(thumbImage.getWidth()).isEqualTo(600);
		assertThat(thumbImage.getHeight()).isEqualTo(400);

		// Beschreibung setzen
		Map<String, Object> updated = client.patch().uri("/api/photos/{id}", photoId)
				.header(HttpHeaders.AUTHORIZATION, bearer(token))
				.contentType(MediaType.APPLICATION_JSON)
				.body(Map.of("description", "Kolosseum am Abend"))
				.retrieve().body(MAP);
		assertThat(updated).containsEntry("description", "Kolosseum am Abend");
		assertThat((List<?>) updated.get("albums")).hasSize(1);

		// Kommentar schreiben
		Map<String, Object> comment = client.post().uri("/api/photos/{id}/comments", photoId)
				.header(HttpHeaders.AUTHORIZATION, bearer(token))
				.contentType(MediaType.APPLICATION_JSON)
				.body(Map.of("text", "Schöner Abend!"))
				.retrieve().body(MAP);
		assertThat(comment).containsEntry("author", "tester");
		long commentId = id(comment);

		// Fremden Kommentar darf man nicht löschen
		assertThatThrownBy(() -> client.delete().uri("/api/comments/{id}", commentId)
				.header(HttpHeaders.AUTHORIZATION, bearer(anna)).retrieve().toBodilessEntity())
				.isInstanceOfSatisfying(HttpClientErrorException.class,
						e -> assertThat(e.getStatusCode()).isEqualTo(HttpStatus.FORBIDDEN));

		client.delete().uri("/api/comments/{id}", commentId)
				.header(HttpHeaders.AUTHORIZATION, bearer(token)).retrieve().toBodilessEntity();
		assertThat(client.get().uri("/api/photos/{id}/comments", photoId)
				.header(HttpHeaders.AUTHORIZATION, bearer(token)).retrieve().body(LIST)).isEmpty();

		// Album löschen: Foto bleibt, ist dann "unsortiert"
		client.delete().uri("/api/albums/{id}", albumId)
				.header(HttpHeaders.AUTHORIZATION, bearer(token)).retrieve().toBodilessEntity();
		List<Map<String, Object>> unsorted = client.get().uri("/api/photos?unsorted=true")
				.header(HttpHeaders.AUTHORIZATION, bearer(token)).retrieve().body(LIST);
		assertThat(unsorted).extracting(p -> ((Number) p.get("id")).longValue()).contains(photoId);

		// Foto löschen
		client.delete().uri("/api/photos/{id}", photoId)
				.header(HttpHeaders.AUTHORIZATION, bearer(token)).retrieve().toBodilessEntity();
		assertThatThrownBy(() -> client.get().uri("/api/photos/{id}", photoId)
				.header(HttpHeaders.AUTHORIZATION, bearer(token)).retrieve().toBodilessEntity())
				.isInstanceOfSatisfying(HttpClientErrorException.class,
						e -> assertThat(e.getStatusCode()).isEqualTo(HttpStatus.NOT_FOUND));
	}

	@Test
	void rejectsNonImages() {
		String token = login("tester", "test-passwort");

		MultiValueMap<String, Object> parts = filePart("hallo".getBytes(), MediaType.TEXT_PLAIN, "a.txt");
		assertThatThrownBy(() -> client.post().uri("/api/photos")
				.header(HttpHeaders.AUTHORIZATION, bearer(token))
				.contentType(MediaType.MULTIPART_FORM_DATA)
				.body(parts)
				.retrieve().toBodilessEntity())
				.isInstanceOfSatisfying(HttpClientErrorException.class,
						e -> {
							assertThat(e.getStatusCode()).isEqualTo(HttpStatus.UNSUPPORTED_MEDIA_TYPE);
							assertThat(e.getResponseBodyAsString()).contains("Nur JPEG");
						});
	}

	@Test
	void shareLinkGivesReadOnlyAccessToAlbumOnly() throws Exception {
		String token = login("tester", "test-passwort");

		long shared = id(createAlbum(token, "Hochzeit"));
		long secret = id(createAlbum(token, "Privat"));
		long sharedPhoto = id(upload(token, shared));
		long secretPhoto = id(upload(token, secret));
		client.patch().uri("/api/photos/{id}", sharedPhoto).header(HttpHeaders.AUTHORIZATION, bearer(token))
				.contentType(MediaType.APPLICATION_JSON).body(Map.of("description", "Der Tanz"))
				.retrieve().toBodilessEntity();

		// Noch nicht freigegeben
		Map<String, Object> album = client.get().uri("/api/albums/{id}", shared)
				.header(HttpHeaders.AUTHORIZATION, bearer(token)).retrieve().body(MAP);
		assertThat(album.get("shareToken")).isNull();

		// Freigeben; zweiter Aufruf liefert denselben Link
		String share = (String) client.post().uri("/api/albums/{id}/share", shared)
				.header(HttpHeaders.AUTHORIZATION, bearer(token)).retrieve().body(MAP).get("shareToken");
		assertThat(share).hasSizeGreaterThanOrEqualTo(40);
		assertThat(client.post().uri("/api/albums/{id}/share", shared)
				.header(HttpHeaders.AUTHORIZATION, bearer(token)).retrieve().body(MAP).get("shareToken")).isEqualTo(share);

		// Ohne Login lesbar, ohne Dateiname/GPS
		Map<String, Object> pub = client.get().uri("/api/public/shares/{t}", share).retrieve().body(MAP);
		assertThat(pub).containsEntry("name", "Hochzeit");
		List<?> photos = (List<?>) pub.get("photos");
		assertThat(photos).hasSize(1);
		@SuppressWarnings("unchecked")
		Map<String, Object> photo = (Map<String, Object>) photos.get(0);
		assertThat(photo.get("description")).isEqualTo("Der Tanz");
		assertThat(photo).doesNotContainKeys("originalFilename", "latitude", "longitude");

		byte[] thumb = client.get().uri("/api/public/shares/{t}/photos/{p}/thumbnail", share, sharedPhoto)
				.retrieve().body(byte[].class);
		assertThat(thumb).isNotEmpty();
		client.get().uri("/api/public/shares/{t}/photos/{p}/file", share, sharedPhoto).retrieve().toBodilessEntity();

		// Fotos aus anderen Alben sind über den Link nicht erreichbar
		expectStatus(() -> client.get().uri("/api/public/shares/{t}/photos/{p}/file", share, secretPhoto)
				.retrieve().toBodilessEntity(), HttpStatus.NOT_FOUND);

		// Nur lesend: Schreiben ohne Login bleibt verboten
		expectStatus(() -> client.post().uri("/api/photos/{id}/comments", sharedPhoto)
				.contentType(MediaType.APPLICATION_JSON).body(Map.of("text", "Spam"))
				.retrieve().toBodilessEntity(), HttpStatus.UNAUTHORIZED);

		// Falscher Schlüssel
		expectStatus(() -> client.get().uri("/api/public/shares/{t}", "x".repeat(43))
				.retrieve().toBodilessEntity(), HttpStatus.NOT_FOUND);

		// Freigabe beenden: Link ist sofort tot
		client.delete().uri("/api/albums/{id}/share", shared)
				.header(HttpHeaders.AUTHORIZATION, bearer(token)).retrieve().toBodilessEntity();
		expectStatus(() -> client.get().uri("/api/public/shares/{t}", share)
				.retrieve().toBodilessEntity(), HttpStatus.NOT_FOUND);
		expectStatus(() -> client.get().uri("/api/public/shares/{t}/photos/{p}/thumbnail", share, sharedPhoto)
				.retrieve().toBodilessEntity(), HttpStatus.NOT_FOUND);
	}

	private Map<String, Object> createAlbum(String token, String name) {
		return client.post().uri("/api/albums").header(HttpHeaders.AUTHORIZATION, bearer(token))
				.contentType(MediaType.APPLICATION_JSON)
				.body(Map.of("name", name, "type", "FOLDER"))
				.retrieve().body(MAP);
	}

	private Map<String, Object> upload(String token, long albumId) throws Exception {
		return client.post().uri("/api/photos?albumId={id}", albumId)
				.header(HttpHeaders.AUTHORIZATION, bearer(token))
				.contentType(MediaType.MULTIPART_FORM_DATA)
				.body(filePart(jpeg(400, 300), MediaType.IMAGE_JPEG, "bild.jpg"))
				.retrieve().body(MAP);
	}

	private static void expectStatus(Runnable call, HttpStatus status) {
		assertThatThrownBy(call::run)
				.isInstanceOfSatisfying(HttpClientErrorException.class,
						e -> assertThat(e.getStatusCode()).isEqualTo(status));
	}

	private String login(String user, String password) {
		Map<String, Object> response = client.post().uri("/api/auth/login")
				.contentType(MediaType.APPLICATION_JSON)
				.body(Map.of("username", user, "password", password))
				.retrieve().body(MAP);
		return (String) response.get("token");
	}

	private static MultiValueMap<String, Object> filePart(byte[] content, MediaType type, String filename) {
		HttpHeaders headers = new HttpHeaders();
		headers.setContentType(type);
		headers.setContentDisposition(ContentDisposition.formData().name("file").filename(filename).build());
		MultiValueMap<String, Object> parts = new LinkedMultiValueMap<>();
		parts.add("file", new HttpEntity<>(new ByteArrayResource(content), headers));
		return parts;
	}

	private static String bearer(String token) {
		return "Bearer " + token;
	}

	private static long id(Map<String, Object> map) {
		return ((Number) map.get("id")).longValue();
	}

	private static byte[] jpeg(int width, int height) throws Exception {
		BufferedImage image = new BufferedImage(width, height, BufferedImage.TYPE_INT_RGB);
		ByteArrayOutputStream out = new ByteArrayOutputStream();
		ImageIO.write(image, "jpg", out);
		return out.toByteArray();
	}
}
