package com.example.photo;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.scheduling.annotation.EnableScheduling;

@SpringBootApplication
@EnableScheduling // GeocodingJob
public class Manager1Application {

	public static void main(String[] args) {
		SpringApplication.run(Manager1Application.class, args);
	}

}
