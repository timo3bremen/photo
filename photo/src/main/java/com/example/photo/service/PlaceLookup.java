package com.example.photo.service;

import java.util.Optional;

/** Wandelt GPS-Koordinaten in einen lesbaren Ortsnamen um (Reverse-Geocoding). */
public interface PlaceLookup {

	/**
	 * @return Ortsname, oder leer, wenn es an der Stelle keinen gibt (z. B. auf dem Meer)
	 * @throws RuntimeException bei Netzwerk-/Serverfehlern (wird später erneut versucht)
	 */
	Optional<String> lookup(double latitude, double longitude);
}
