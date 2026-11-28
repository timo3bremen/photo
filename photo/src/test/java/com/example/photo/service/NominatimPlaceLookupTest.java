package com.example.photo.service;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.Map;

import org.junit.jupiter.api.Test;

class NominatimPlaceLookupTest {

	@Test
	void cityWithDistrict() {
		assertThat(NominatimPlaceLookup.format(Map.of("address",
				Map.of("suburb", "Trastevere", "city", "Rom", "state", "Latium", "country", "Italien"))))
				.isEqualTo("Trastevere, Rom, Italien");
	}

	@Test
	void countrysideUsesCountyAndState() {
		assertThat(NominatimPlaceLookup.format(Map.of("address",
				Map.of("county", "Landkreis Garmisch-Partenkirchen", "state", "Bayern", "country", "Deutschland"))))
				.isEqualTo("Landkreis Garmisch-Partenkirchen, Bayern, Deutschland");
	}

	@Test
	void noDuplicatesAndErrorsGiveNull() {
		assertThat(NominatimPlaceLookup.format(Map.of("address",
				Map.of("city_district", "Berlin", "city", "Berlin", "country", "Deutschland"))))
				.isEqualTo("Berlin, Deutschland");
		assertThat(NominatimPlaceLookup.format(Map.of("error", "Unable to geocode"))).isNull();
	}
}
