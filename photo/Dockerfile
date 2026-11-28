# --- Build ---
FROM maven:3.9-eclipse-temurin-21 AS build
WORKDIR /app
COPY pom.xml .
RUN mvn -B -q dependency:go-offline
COPY src src
# Tests brauchen eine Datenbank und laufen deshalb nicht im Image-Build.
RUN mvn -B -q -DskipTests package

# --- Laufzeit ---
FROM eclipse-temurin:21-jre
WORKDIR /app
# ffmpeg/ffprobe: Vorschaubilder und Metadaten für Videos
RUN apt-get update  && apt-get install -y --no-install-recommends ffmpeg  && rm -rf /var/lib/apt/lists/*
RUN useradd --system --uid 1001 photo \
 && mkdir -p /data/uploads \
 && chown photo /data/uploads
COPY --from=build /app/target/*.jar app.jar
USER photo
EXPOSE 8080
ENTRYPOINT ["java", "-jar", "/app/app.jar"]
