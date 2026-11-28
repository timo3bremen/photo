import { Link } from 'react-router'
import { thumbnailUrl, type Album } from '../api'
import { formatDateRange } from '../util'
import { Thumb } from './Thumb'

export function AlbumCard({ album }: { album: Album }) {
  const dates = formatDateRange(album.startDate, album.endDate)
  const empty = (
    <span className="album-card__empty" aria-hidden="true">
      {album.type === 'FOLDER' ? '📁' : album.type === 'TRIP' ? '🧳' : '📍'}
    </span>
  )
  return (
    <Link to={`/albums/${album.id}`} className="album-card">
      <div className="album-card__cover">
        {album.coverPhotoId ? <Thumb src={thumbnailUrl(album.coverPhotoId)} alt="" fallback={empty} /> : empty}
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
