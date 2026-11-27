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
  description: string | null
  takenAt: string | null
  latitude: number | null
  longitude: number | null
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
  comments: Comment[]
}

export interface PublicAlbum {
  name: string
  type: AlbumType
  description: string | null
  startDate: string | null
  endDate: string | null
  photos: PublicPhoto[]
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
    let message = res.statusText || `Fehler ${res.status}`
    try {
      const body = await res.json()
      message = body.message || body.detail || body.error || message
    } catch {
      // keine JSON-Antwort
    }
    if (res.status === 413) {
      message = 'Datei zu groß (max. 50 MB)'
    }
    throw new ApiError(res.status, message)
  }
  if (res.status === 204) {
    return undefined as T
  }
  return res.json() as Promise<T>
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
  shareAlbum: (id: number) => request<Album>(`/api/albums/${id}/share`, { method: 'POST' }),
  unshareAlbum: (id: number) => request<void>(`/api/albums/${id}/share`, { method: 'DELETE' }),

  photos: (unsorted = false) => request<Photo[]>(`/api/photos${unsorted ? '?unsorted=true' : ''}`),
  photo: (id: number) => request<Photo>(`/api/photos/${id}`),
  updatePhoto: (id: number, patch: { description?: string; albumIds?: number[] }) =>
    request<Photo>(`/api/photos/${id}`, { method: 'PATCH', body: json(patch) }),
  deletePhoto: (id: number) => request<void>(`/api/photos/${id}`, { method: 'DELETE' }),
  uploadPhoto: (file: File, albumId?: number) => {
    const form = new FormData()
    form.append('file', file)
    return request<Photo>(`/api/photos${albumId ? `?albumId=${albumId}` : ''}`, { method: 'POST', body: form })
  },

  comments: (photoId: number) => request<Comment[]>(`/api/photos/${photoId}/comments`),
  addComment: (photoId: number, text: string) =>
    request<Comment>(`/api/photos/${photoId}/comments`, { method: 'POST', body: json({ text }) }),
  deleteComment: (id: number) => request<void>(`/api/comments/${id}`, { method: 'DELETE' }),
}

/** Bild-URLs für img-Tags: Das Token steckt im Query-Parameter, weil img keine Header senden kann. */
export function thumbnailUrl(photoId: number) {
  return `${API_URL}/api/photos/${photoId}/thumbnail?access_token=${encodeURIComponent(token ?? '')}`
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
  thumbnailUrl: (shareToken: string, photoId: number) =>
    `${API_URL}/api/public/shares/${encodeURIComponent(shareToken)}/photos/${photoId}/thumbnail`,
  photoUrl: (shareToken: string, photoId: number) =>
    `${API_URL}/api/public/shares/${encodeURIComponent(shareToken)}/photos/${photoId}/file`,
}
