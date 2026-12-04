/** Basis-URL des Backends. Lokal läuft Spring Boot auf Port 8080. */
export const API_URL = (import.meta.env.VITE_API_URL ?? 'http://localhost:8080').replace(/\/$/, '')

// ---------- Typen ----------

export type AlbumType = 'FOLDER' | 'TRIP' | 'PLACE'

export const ALBUM_TYPES: AlbumType[] = ['TRIP', 'PLACE', 'FOLDER']

export const ALBUM_TYPE_LABELS: Record<AlbumType, { singular: string; plural: string }> = {
  FOLDER: { singular: 'Ordner', plural: 'Ordner' },
  TRIP: { singular: 'Urlaub', plural: 'Urlaube' },
  PLACE: { singular: 'Ort', plural: 'Orte' },
}

export interface Album {
  id: number
  name: string
  type: AlbumType
  description: string | null
  parentId: number | null
  startDate: string | null
  endDate: string | null
  photoCount: number
  coverPhotoId: number | null
  /** Geheimer Schlüssel des Freigabe-Links; null = nicht freigegeben. */
  shareToken: string | null
  /** Nur bei Urlauben: zugeordnete Orte (werden beim Teilen mit freigegeben). */
  placeIds: number[]
  createdAt: string
}

export interface AlbumInput {
  name: string
  type: AlbumType
  description: string | null
  parentId: number | null
  startDate: string | null
  endDate: string | null
}

export interface AlbumRef {
  id: number
  name: string
  type: AlbumType
}

export interface Photo {
  id: number
  originalFilename: string | null
  contentType: string
  sizeBytes: number
  width: number | null
  height: number | null
  video: boolean
  /** Nur bei Videos. */
  durationSeconds: number | null
  description: string | null
  takenAt: string | null
  latitude: number | null
  longitude: number | null
  /** Ortsname aus den GPS-Daten (wird im Hintergrund nachgeschlagen, kann noch fehlen). */
  placeName: string | null
  uploadedAt: string
  albums: AlbumRef[]
  commentCount: number
}

export interface Comment {
  id: number
  author: string | null
  text: string
  createdAt: string
}

/** Foto in einem freigegebenen Album (ohne Dateiname und GPS). */
export interface PublicPhoto {
  id: number
  description: string | null
  takenAt: string | null
  width: number | null
  height: number | null
  video: boolean
  durationSeconds: number | null
  comments: Comment[]
}

export interface PublicAlbum {
  name: string
  type: AlbumType
  description: string | null
  startDate: string | null
  endDate: string | null
  photos: PublicPhoto[]
  /** Bei einem geteilten Urlaub: seine Orte. */
  places: PublicPlace[]
}

export interface PublicPlace {
  id: number
  name: string
  photoCount: number
  coverPhotoId: number | null
}

// ---------- Sitzung ----------

const TOKEN_KEY = 'photo.token'
const USER_KEY = 'photo.user'

let token: string | null = localStorage.getItem(TOKEN_KEY)
let onUnauthorized: () => void = () => {}

export function storedUser(): string | null {
  return token ? localStorage.getItem(USER_KEY) : null
}

export function setUnauthorizedHandler(handler: () => void) {
  onUnauthorized = handler
}

export function clearSession() {
  token = null
  localStorage.removeItem(TOKEN_KEY)
  localStorage.removeItem(USER_KEY)
}

// ---------- HTTP ----------

export class ApiError extends Error {
  status: number

  constructor(status: number, message: string) {
    super(message)
    this.status = status
  }
}

async function request<T>(path: string, init: RequestInit = {}, withAuth = true): Promise<T> {
  const headers = new Headers(init.headers)
  if (withAuth && token) {
    headers.set('Authorization', `Bearer ${token}`)
  }
  if (init.body && !(init.body instanceof FormData)) {
    headers.set('Content-Type', 'application/json')
  }

  let res: Response
  try {
    res = await fetch(`${API_URL}${path}`, { ...init, headers })
  } catch {
    throw new ApiError(0, 'Server nicht erreichbar')
  }

  if (res.status === 401 && withAuth) {
    clearSession()
    onUnauthorized()
    throw new ApiError(401, 'Bitte erneut anmelden')
  }
  if (!res.ok) {
    throw new ApiError(res.status, errorMessage(res.status, res.statusText, await res.text().catch(() => '')))
  }
  if (res.status === 204) {
    return undefined as T
  }
  return res.json() as Promise<T>
}

/** Fehlermeldung aus einer Spring-Fehlerantwort ({ message, detail, error }). */
function errorMessage(status: number, statusText: string, body: string): string {
  if (status === 413) return `Datei zu groß (max. ${formatMaxSize()})`
  let message = statusText || `Fehler ${status}`
  try {
    const parsed = JSON.parse(body)
    message = parsed.message || parsed.detail || parsed.error || message
  } catch {
    // keine JSON-Antwort
  }
  return message
}

/** Größte erlaubte Datei, muss zu spring.servlet.multipart.max-file-size und nginx passen. */
export const MAX_UPLOAD_BYTES = 1024 * 1024 * 1024

function formatMaxSize() {
  return `${Math.round(MAX_UPLOAD_BYTES / 1024 / 1024 / 1024)} GB`
}

/** Fotos und Videos, die das Backend annimmt (siehe PhotoService.ALLOWED_TYPES). */
export const UPLOAD_ACCEPT =
  'image/jpeg,image/png,image/webp,image/gif,video/mp4,video/quicktime,video/webm,video/3gpp,.mov,.mp4,.m4v'

/**
 * Lädt eine Datei hoch und meldet den Fortschritt in Bytes.
 * XMLHttpRequest statt fetch, weil nur XHR den Upload-Fortschritt liefert.
 * Netzwerkfehler (z. B. Handy hat die Seite im Hintergrund pausiert) → ApiError mit Status 0.
 */
function uploadWithProgress<T>(path: string, form: FormData, onProgress: (loaded: number) => void): Promise<T> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest()
    xhr.open('POST', `${API_URL}${path}`)
    if (token) xhr.setRequestHeader('Authorization', `Bearer ${token}`)
    xhr.upload.onprogress = (e) => onProgress(e.loaded)
    xhr.onerror = () => reject(new ApiError(0, 'Verbindung unterbrochen'))
    xhr.ontimeout = () => reject(new ApiError(0, 'Zeitüberschreitung'))
    xhr.onabort = () => reject(new ApiError(0, 'Abgebrochen'))
    xhr.onload = () => {
      if (xhr.status === 401) {
        clearSession()
        onUnauthorized()
        reject(new ApiError(401, 'Bitte erneut anmelden'))
      } else if (xhr.status >= 200 && xhr.status < 300) {
        try {
          resolve(JSON.parse(xhr.responseText) as T)
        } catch {
          reject(new ApiError(xhr.status, 'Ungültige Antwort vom Server'))
        }
      } else {
        reject(new ApiError(xhr.status, errorMessage(xhr.status, xhr.statusText, xhr.responseText)))
      }
    }
    xhr.send(form)
  })
}

const json = (body: unknown) => JSON.stringify(body)

// ---------- Endpunkte ----------

export async function health(): Promise<boolean> {
  try {
    const r = await request<{ status: string }>('/api/health', {}, false)
    return r.status === 'ok'
  } catch {
    return false
  }
}

export async function login(username: string, password: string): Promise<string> {
  const r = await request<{ token: string; username: string }>(
    '/api/auth/login',
    { method: 'POST', body: json({ username, password }) },
    false,
  )
  token = r.token
  localStorage.setItem(TOKEN_KEY, r.token)
  localStorage.setItem(USER_KEY, r.username)
  return r.username
}

export const api = {
  albums: (type?: AlbumType) => request<Album[]>(`/api/albums${type ? `?type=${type}` : ''}`),
  album: (id: number) => request<Album>(`/api/albums/${id}`),
  createAlbum: (input: AlbumInput) => request<Album>('/api/albums', { method: 'POST', body: json(input) }),
  updateAlbum: (id: number, input: AlbumInput) =>
    request<Album>(`/api/albums/${id}`, { method: 'PUT', body: json(input) }),
  deleteAlbum: (id: number) => request<void>(`/api/albums/${id}`, { method: 'DELETE' }),
  albumPhotos: (id: number) => request<Photo[]>(`/api/albums/${id}/photos`),
  setTripPlaces: (tripId: number, placeIds: number[]) =>
    request<Album>(`/api/albums/${tripId}/places`, { method: 'PUT', body: json({ placeIds }) }),
  shareAlbum: (id: number) => request<Album>(`/api/albums/${id}/share`, { method: 'POST' }),
  unshareAlbum: (id: number) => request<void>(`/api/albums/${id}/share`, { method: 'DELETE' }),

  photos: (unsorted = false) => request<Photo[]>(`/api/photos${unsorted ? '?unsorted=true' : ''}`),
  photo: (id: number) => request<Photo>(`/api/photos/${id}`),
  updatePhoto: (id: number, patch: { description?: string; albumIds?: number[] }) =>
    request<Photo>(`/api/photos/${id}`, { method: 'PATCH', body: json(patch) }),
  deletePhoto: (id: number) => request<void>(`/api/photos/${id}`, { method: 'DELETE' }),
  /** Foto oder Video hochladen; onProgress bekommt die bisher gesendeten Bytes. */
  uploadPhoto: (file: File, albumId: number | undefined, onProgress: (loaded: number) => void) => {
    const form = new FormData()
    form.append('file', file)
    return uploadWithProgress<Photo>(`/api/photos${albumId ? `?albumId=${albumId}` : ''}`, form, onProgress)
  },

  comments: (photoId: number) => request<Comment[]>(`/api/photos/${photoId}/comments`),
  addComment: (photoId: number, text: string) =>
    request<Comment>(`/api/photos/${photoId}/comments`, { method: 'POST', body: json({ text }) }),
  deleteComment: (id: number) => request<void>(`/api/comments/${id}`, { method: 'DELETE' }),
}

/**
 * Version der Vorschaubilder. Hochzählen, wenn das Backend sie in anderer Größe erzeugt:
 * Browser cachen sie ein Jahr lang und würden sonst die alten weiter zeigen.
 */
const THUMB_VERSION = 2

/** Bild-URLs für img-Tags: Das Token steckt im Query-Parameter, weil img keine Header senden kann. */
export function thumbnailUrl(photoId: number) {
  return `${API_URL}/api/photos/${photoId}/thumbnail?v=${THUMB_VERSION}&access_token=${encodeURIComponent(token ?? '')}`
}

export function photoUrl(photoId: number) {
  return `${API_URL}/api/photos/${photoId}/file?access_token=${encodeURIComponent(token ?? '')}`
}

// ---------- Öffentliche Freigabe (ohne Login) ----------

/** Link, den der QR-Code enthält: zeigt auf die öffentliche Ansicht dieses Frontends. */
export function shareLink(shareToken: string) {
  return `${window.location.origin}/s/${shareToken}`
}

export const publicApi = {
  album: (shareToken: string) =>
    request<PublicAlbum>(`/api/public/shares/${encodeURIComponent(shareToken)}`, {}, false),
  /** Ort innerhalb eines geteilten Urlaubs. */
  place: (shareToken: string, placeId: number) =>
    request<PublicAlbum>(`/api/public/shares/${encodeURIComponent(shareToken)}/places/${placeId}`, {}, false),
  thumbnailUrl: (shareToken: string, photoId: number) =>
    `${API_URL}/api/public/shares/${encodeURIComponent(shareToken)}/photos/${photoId}/thumbnail?v=${THUMB_VERSION}`,
  photoUrl: (shareToken: string, photoId: number) =>
    `${API_URL}/api/public/shares/${encodeURIComponent(shareToken)}/photos/${photoId}/file`,
}
