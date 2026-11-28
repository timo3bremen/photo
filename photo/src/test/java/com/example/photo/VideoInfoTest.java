package com.example.photo;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.LocalDateTime;

import org.junit.jupiter.api.Test;

import com.example.photo.service.VideoInfo;

class VideoInfoTest {

	@Test
	void readsIphoneVideo() {
		// gekürzte Ausgabe von ffprobe -show_streams -show_format -of default=noprint_wrappers=1
		String output = """
				index=0
				codec_name=h264
				width=1920
				height=1080
				coded_width=1920
				duration=12.345000
				TAG:creation_time=2025-06-03T16:42:10.000000Z
				side_data_type=Display Matrix
				rotation=-90
				filename=/data/uploads/originals/x.mov
				duration=12.400000
				TAG:com.apple.quicktime.location.ISO6709=+41.8902+012.4922+021.000/
				TAG:com.apple.quicktime.creationdate=2025-06-03T18:42:09+0200
				""";
		VideoInfo info = VideoInfo.parseFfprobe(output);
		assertThat(info.width()).isEqualTo(1080);
		assertThat(info.height()).isEqualTo(1920);
		assertThat(info.durationSeconds()).isEqualTo(12.345);
		assertThat(info.takenAt()).isEqualTo(LocalDateTime.of(2025, 6, 3, 18, 42, 9));
		assertThat(info.latitude()).isEqualTo(41.8902);
		assertThat(info.longitude()).isEqualTo(12.4922);
	}

	@Test
	void readsAndroidVideoWithUtcTime() {
		String output = """
				width=1280
				height=720
				duration=N/A
				TAG:creation_time=2025-01-10T09:00:00.000000Z
				TAG:location=+52.5200+013.4050/
				duration=3.5
				""";
		VideoInfo info = VideoInfo.parseFfprobe(output);
		assertThat(info.width()).isEqualTo(1280);
		assertThat(info.durationSeconds()).isEqualTo(3.5);
		// UTC 09:00 = 10:00 deutsche Winterzeit
		assertThat(info.takenAt()).isEqualTo(LocalDateTime.of(2025, 1, 10, 10, 0));
		assertThat(info.latitude()).isEqualTo(52.52);
	}

	@Test
	void ignoresMissingOrBogusValues() {
		VideoInfo info = VideoInfo.parseFfprobe("TAG:creation_time=1970-01-01T00:00:00.000000Z\nTAG:location=+00.0000+000.0000/\n");
		assertThat(info.takenAt()).isNull();
		assertThat(info.latitude()).isNull();
		assertThat(info.width()).isNull();
	}
}
