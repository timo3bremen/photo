import { Link } from 'react-router'
import { thumbnailUrl, type AlbumType } from '../api'
import { formatDateRange } from '../util'
import { Thumb } from './Thumb'

interface CardAlbum {
  id: number
  name: string
  type: AlbumType
  photoCount: number
  coverPhotoId: number | null
  startDate?: string | null
  endDate?: string | null
}

interface Props {
  album: CardAlbum
  /** Ziel des Links, Standard: private Album-Seite. */
  to?: string
  /** URL des Vorschaubilds, Standard: privates Vorschaubild. */
  coverUrl?: (photoId: number) => string
}

export function AlbumCard({ album, to = `/albums/${album.id}`, coverUrl = thumbnailUrl }: Props) {
  const dates = formatDateRange(album.startDate ?? null, album.endDate ?? null)
  const empty = (
    <span className="album-card__empty" aria-hidden="true">
      {album.type === 'FOLDER' ? '📁' : album.type === 'TRIP' ? '🧳' : '📍'}
    </span>
  )
  return (
    <Link to={to} className="album-card">
      <div className="album-card__cover">
        {album.coverPhotoId ? <Thumb src={coverUrl(album.coverPhotoId)} alt="" fallback={empty} /> : empty}
      </div>
      <div className="album-card__body">
        <strong>{album.name}</strong>
        <span className="muted">
          {album.photoCount} {album.photoCount === 1 ? 'Foto' : 'Fotos'}
          {dates && ` · ${dates}`}
        </span>
      </div>
    </Link>
  )
}
