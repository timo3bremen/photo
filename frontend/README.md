# Photo – Frontend

React + TypeScript + Vite. Wird als Static Site auf Render ausgeliefert.

## Lokal starten

```bash
npm install
cp .env.example .env.local   # VITE_API_URL anpassen
npm run dev
```

Benötigt Node >= 22.12 (siehe `.node-version`).

## Render (Static Site)

| Einstellung        | Wert                                   |
|--------------------|----------------------------------------|
| Root Directory     | `frontend`                             |
| Build Command      | `npm ci && npm run build`              |
| Publish Directory  | `dist`                                 |
| Environment        | `VITE_API_URL=https://<backend-domain>` |
| Redirects/Rewrites | `/*` → `/index.html` (Rewrite)         |
