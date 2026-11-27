import { Link } from 'react-router'
import { thumbnailUrl, type Album } from '../api'
import { formatDateRange } from '../util'

export function AlbumCard({ album }: { album: Album }) {
  const dates = formatDateRange(album.startDate, album.endDate)
  return (
    <Link to={`/albums/${album.id}`} className="album-card">
      <div className="album-card__cover">
        {album.coverPhotoId ? (
          <img src={thumbnailUrl(album.coverPhotoId)} alt="" loading="lazy" />
        ) : (
          <span className="album-card__empty" aria-hidden="true">
            {album.type === 'FOLDER' ? '📁' : album.type === 'TRIP' ? '🧳' : '📍'}
          </span>
        )}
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
