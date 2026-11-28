# Deployment

So kommen Änderungen live. **Frontend** = Render (automatisch), **Backend** = Docker-Container `photo-backend` auf dem eigenen Server (manuell).

> ⚠️ Auf dem Server läuft außerdem der **Football Manager** (`manager-backend`). Alle Befehle hier betreffen **nur** `photo-backend`.
> Nie `docker restart`/`docker rm` ohne Container-Namen, nie `docker system prune`, Postgres **nicht** neu starten, nginx nur per `reload`.

---

## 1. Code pushen (lokal)

```bash
cd ~/git/photo            # bzw. C:\Users\…\git\photo
git status
git add -A
git commit -m "Beschreibung der Änderung"
git push origin master
```

## 2. Frontend (Render)

Läuft **automatisch** nach dem Push (Build dauert 1–2 Minuten).

- Status prüfen: Render-Dashboard → Static Site → **Events**.
- Nur wenn sich `VITE_API_URL` ändert: Render → **Environment** anpassen → **Manual Deploy → Deploy latest commit** (die Variable wird beim Build eingebacken).

Render-Einstellungen (zur Kontrolle):

| Einstellung | Wert |
|---|---|
| Root Directory | `frontend` |
| Build Command | `npm ci && npm run build` |
| Publish Directory | `dist` |
| Environment | `VITE_API_URL=https://timo-photo.duckdns.org` |
| Redirects/Rewrites | `/*` → `/index.html` (Rewrite) |

## 3. Backend (Server)

Nötig, sobald sich etwas in `photo/` geändert hat. Per SSH als root auf dem Server:

```bash
# Neuen Code holen
cd /opt/photo && git pull

# Aktuelles Image als Sicherung behalten (für Rollback)
docker tag photo-backend photo-backend:previous

# Neues Image bauen (dauert beim ersten Mal ein paar Minuten)
docker build -t photo-backend /opt/photo/photo

# Alten Container ersetzen
docker rm -f photo-backend
docker run -d --name photo-backend --restart unless-stopped \
  -p 127.0.0.1:18090:8080 \
  --env-file /opt/photo-backend.env \
  -v /srv/photo/uploads:/data/uploads \
  photo-backend
```

### Prüfen

```bash
sleep 20
docker logs --tail 30 photo-backend                     # "Started Manager1Application" ohne ERROR
curl -s http://127.0.0.1:18090/api/health; echo         # {"status":"ok"}
curl -s https://timo-photo.duckdns.org/api/health; echo # {"status":"ok"}
```

Danach https://photo-5uzk.onrender.com öffnen: Punkt unten im Footer muss **grün** sein.

### Rollback (falls das neue Backend nicht startet)

```bash
docker rm -f photo-backend
docker run -d --name photo-backend --restart unless-stopped \
  -p 127.0.0.1:18090:8080 \
  --env-file /opt/photo-backend.env \
  -v /srv/photo/uploads:/data/uploads \
  photo-backend:previous
```

> Hinweis: Hibernate ergänzt neue Spalten/Tabellen beim Start automatisch (`ddl-auto=update`), entfernt aber nichts. Ein Rollback auf eine ältere Version funktioniert daher in der Regel trotzdem.

### Aufräumen (gelegentlich)

Alte, unbenutzte Photo-Images löschen, **nur gezielt**:

```bash
docker images photo-backend
docker image rm <IMAGE-ID>        # nur alte photo-backend-Images, nie andere
```

---

## Konfiguration auf dem Server

### Umgebungsvariablen: `/opt/photo-backend.env`

Liegt **außerhalb** des Repos (`chmod 600`), wird **nie** committet.

```
DB_HOST=172.17.0.1
DB_PASSWORD=<Passwort von photo_user>
UPLOAD_DIR=/data/uploads
APP_USERS=timo:<passwort>,anna:<passwort>
APP_JWT_SECRET=<openssl rand -base64 48>
```

Nach Änderungen an dieser Datei: Container neu erstellen (Befehle `docker rm -f` + `docker run` aus Abschnitt 3, kein neuer Build nötig).

- Neuer Benutzer: in `APP_USERS` ergänzen (Komma-getrennt, Passwort ohne Komma).
- `APP_JWT_SECRET` ändern = alle Benutzer werden abgemeldet.

### Dateien und Pfade

| Was | Wo |
|---|---|
| Code (Git-Clone) | `/opt/photo` |
| Umgebungsvariablen | `/opt/photo-backend.env` |
| Hochgeladene Bilder | `/srv/photo/uploads` (`originals/`, `thumbs/`) – gehört UID 1001 |
| nginx-Konfiguration | `/etc/nginx/sites-available/photo` (Link in `sites-enabled`) |
| Zertifikat | certbot, Name `timo-photo.duckdns.org` (erneuert sich automatisch) |
| Datenbank | PostgreSQL, DB `apps`, Schema `photo`, Rolle `photo_user` |

### nginx geändert?

```bash
nginx -t && systemctl reload nginx
```

### Upload-Größe (Videos)

Spring erlaubt bis **1 GB** pro Datei (`UPLOAD_MAX_SIZE`, Standard `1GB`; das Frontend prüft dieselbe Grenze in `MAX_UPLOAD_BYTES`). nginx muss mindestens so viel durchlassen. In `/etc/nginx/sites-available/photo` (nur in dieser Datei!):

```nginx
client_max_body_size 1100m;   # etwas mehr als 1 GB wegen Multipart-Overhead
proxy_read_timeout 300s;      # nach dem Upload erzeugt ffmpeg noch das Vorschaubild
```

Danach `nginx -t && systemctl reload nginx`. nginx puffert hochgeladene Dateien zwischen, auf dem Server muss also Platz in `/var/lib/nginx` sein.

---

## Backup

```bash
# Datenbank (nur das Schema photo)
sudo -u postgres pg_dump -d apps -n photo -Fc -f /root/photo-db-$(date +%F).dump

# Bilder
tar czf /root/photo-uploads-$(date +%F).tar.gz -C /srv/photo uploads
```

Wiederherstellen der Datenbank:

```bash
sudo -u postgres pg_restore -d apps --clean --if-exists /root/photo-db-YYYY-MM-DD.dump
```

---

## Fehlersuche

| Problem | Prüfen |
|---|---|
| Footer-Punkt rot | `curl -s https://timo-photo.duckdns.org/api/health` – antwortet nichts: `docker ps --filter name=photo-backend`, `docker logs --tail 50 photo-backend` |
| Container startet nicht | `docker logs photo-backend` – häufig: `APP_USERS ist leer`, falsches `DB_PASSWORD`, `APP_JWT_SECRET` kürzer als 32 Zeichen |
| `Passwort-Authentifizierung fehlgeschlagen` | `DB_PASSWORD` in `/opt/photo-backend.env` prüfen; Passwort neu setzen: `sudo -u postgres psql -c '\password photo_user'` |
| Upload schlägt fehl („zu groß“) | Max. 1 GB pro Datei: nginx `client_max_body_size` (siehe „Upload-Größe“) und Spring `UPLOAD_MAX_SIZE` |
| Ort wird in der Detailansicht nicht angezeigt | Läuft im Hintergrund (bis 50 Fotos pro Minute). `docker logs photo-backend 2>&1 \| grep -i "Ort für Foto"` zeigt Fehler; abschalten mit `GEOCODING_ENABLED=false` in `/opt/photo-backend.env` |
| Video ohne Vorschaubild (🎬-Platzhalter) | `docker exec photo-backend ffprobe -version` – fehlt ffmpeg, Image neu bauen. Logs: `docker logs photo-backend 2>&1 \| grep -i video` |
| Upload schlägt fehl („konnte nicht gespeichert werden“) | Rechte: `chown -R 1001:1001 /srv/photo/uploads` |
| CORS-Fehler im Browser | Frontend-Adresse in `app.cors.allowed-origins` (`application.properties`) bzw. `CORS_ALLOWED_ORIGINS` |
| Zertifikat abgelaufen | `certbot renew --dry-run`, `certbot certificates` |
| Seite auf Render zeigt 404 bei Unterseiten | Rewrite `/*` → `/index.html` in Render fehlt |
