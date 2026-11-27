# CLAUDE.md

Hinweise für KI-Agenten und Mitwirkende an diesem Projekt.

## Projekt

Private Foto-App: Bilder in **Alben** einsortieren (Urlaub, Ort, Ordner mit Unterordnern), jedes Foto kann eine **Beschreibung** und **Kommentare** haben. Ein Foto kann in mehreren Alben gleichzeitig liegen.

| Teil | Ordner | Technik | Läuft auf |
|---|---|---|---|
| Frontend | `frontend/` | Vite + React + TypeScript, react-router | Render Static Site: https://photo-5uzk.onrender.com |
| Backend | `photo/` | Spring Boot 4, Java 21, JPA, Spring Security (JWT) | Docker-Container auf eigenem Server: https://timo-photo.duckdns.org |
| Datenbank | – | PostgreSQL 17 | eigener Server, DB `apps`, Schema `photo`, Rolle `photo_user` |

Bilddateien liegen **nicht** in der Datenbank, sondern auf dem Server unter `/srv/photo/uploads` (im Container `/data/uploads`): `originals/<uuid>.<ext>` und `thumbs/<uuid>.<ext>.jpg`.

## ⚠️ Regeln für den Server

Auf dem Server läuft außerdem ein **anderes, produktives Projekt (Football Manager)**. Es darf **nicht angefasst** werden:

- Container **`manager-backend`**: nicht stoppen, neu starten, neu bauen oder umkonfigurieren.
- Datenbank **`football_manager`** und Rolle **`manager`**: nicht ändern (keine Rechte, kein Passwort, kein Schema).
- nginx-Datei **`/etc/nginx/sites-available/football-manager`** und deren Zertifikat: nicht ändern.
- **PostgreSQL nicht neu starten.** Das würde die Verbindungen des Managers trennen. Änderungen an `pg_hba.conf` nur per Reload (`SELECT pg_reload_conf();`), und nur nach Rückfrage beim Besitzer.
- nginx nur mit `nginx -t && systemctl reload nginx` neu laden, nie `restart`.
- Bei `docker`-Befehlen immer den Container-Namen **`photo-backend`** explizit angeben. Keine Sammelbefehle wie `docker restart $(docker ps -q)`, `docker system prune` oder `docker compose down` ohne Namen.
- Port **8080** und **8081** sind belegt. Das Photo-Backend nutzt **127.0.0.1:18090**.
- Im Zweifel: **erst fragen, dann ausführen.** Befehle für den Server werden dem Besitzer vorgeschlagen, nicht eigenmächtig ausgeführt.

Die Datenbank `apps` ist als gemeinsame DB für mehrere kleine Projekte gedacht: **pro Projekt ein eigenes Schema und eine eigene Rolle**, die nur auf ihr Schema zugreifen darf.

## Geheimnisse

- **Keine Passwörter, Tokens oder Secrets ins Repo.** Das Repo ist öffentlich.
- Das Backend liest alles aus Umgebungsvariablen. Auf dem Server stehen sie in `/opt/photo-backend.env` (außerhalb des Repos, `chmod 600`).

| Variable | Bedeutung |
|---|---|
| `DB_HOST` | auf dem Server `172.17.0.1` (Docker-Bridge zum Host), lokal `localhost` |
| `DB_PORT`, `DB_NAME`, `DB_USER` | Standard `5432`, `apps`, `photo_user` |
| `DB_PASSWORD` | Passwort von `photo_user` (Pflicht) |
| `APP_USERS` | Login-Benutzer, Format `name:passwort,name2:passwort2` (Pflicht) |
| `APP_JWT_SECRET` | Schlüssel für Login-Tokens, mind. 32 Zeichen. Fehlt er, gelten Logins nur bis zum Neustart |
| `UPLOAD_DIR` | im Container `/data/uploads` |
| `CORS_ALLOWED_ORIGINS` | optional, überschreibt die erlaubten Frontend-Adressen |

Frontend: `VITE_API_URL` (auf Render gesetzt, wird beim Build eingebacken, Änderung erfordert neuen Deploy).

## Entwickeln

### Backend (`photo/`)

```bash
./mvnw test        # Integrationstests mit H2 (In-Memory), keine echte DB nötig
./mvnw compile
```

- Tests: `src/test/java/.../ApiIntegrationTest.java`, Profil `test` (`src/test/resources/application-test.properties`).
- Lokal gegen die echte DB nur per SSH-Tunnel (`ssh -L 5433:localhost:5432 …`, dann `DB_PORT=5433`). Auf dem Entwicklungsrechner belegt bereits etwas Port 5432.
- Schema-Änderungen macht vorerst Hibernate (`ddl-auto=update`). Es dürfen nur Tabellen im Schema `photo` entstehen.
- Spring Boot 4: Manche Properties heißen anders als in Boot 3, z. B. `spring.web.error.include-message` statt `server.error.include-message`.

### Frontend (`frontend/`)

```bash
npm install
npm run dev        # http://localhost:5173
npm run build
npm run lint       # oxlint
```

- Benötigt **Node ≥ 22.12** (Vite 8). Siehe `frontend/.node-version` (24). Auf dem Entwicklungsrechner ist das System-Node zu alt, Node 24 kommt über fnm.
- API-Zugriffe laufen zentral über `src/api.ts`. Bilder werden per `?access_token=` geladen, weil `<img>` keine Header mitsenden kann.

## Deployment

**Frontend:** Push auf `master` → Render baut automatisch (Root Directory `frontend`, Build `npm ci && npm run build`, Publish `dist`, Rewrite `/*` → `/index.html`).

**Backend** (auf dem Server, als root):

```bash
cd /opt/photo && git pull
docker build -t photo-backend /opt/photo/photo
docker rm -f photo-backend
docker run -d --name photo-backend --restart unless-stopped \
  -p 127.0.0.1:18090:8080 \
  --env-file /opt/photo-backend.env \
  -v /srv/photo/uploads:/data/uploads \
  photo-backend
docker logs --tail 20 photo-backend
curl -s https://timo-photo.duckdns.org/api/health   # {"status":"ok"}
```

nginx-Konfiguration der Photo-API: `/etc/nginx/sites-available/photo` (Proxy auf `127.0.0.1:18090`, `client_max_body_size 50m`, HTTPS per certbot).

## Konventionen

- Oberfläche und Fehlermeldungen auf **Deutsch**.
- Code-Bezeichner auf Englisch, Kommentare dürfen Deutsch sein.
- Backend: Controller → Service → Repository. DTOs als Records in `web/dto/Dtos.java`. Entities nie direkt als JSON zurückgeben.
- Neue Endpunkte liegen unter `/api/**` und brauchen einen Login, außer sie werden in `SecurityConfig` ausdrücklich freigegeben.
- **Album-Freigaben** (QR-Code/Link): `/api/public/shares/{token}/**` ist ohne Login erreichbar, nur `GET`, nur Fotos des freigegebenen Albums (`ShareService` prüft das). Öffentliche DTOs enthalten bewusst **keinen Dateinamen und keine GPS-Daten**. Neue Felder dort nur nach Abwägung ergänzen. Frontend-Route: `/s/:token`.
- Neue Backend-Funktionen bekommen einen Test in `ApiIntegrationTest`.
