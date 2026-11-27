import { Link } from 'react-router'
import { thumbnailUrl, type Photo } from '../api'

interface Props {
  photos: Photo[]
  /** Wird an den Link angehängt, z. B. "?album=5", damit "Zurück" ins richtige Album führt. */
  linkSuffix?: string
}

export function PhotoGrid({ photos, linkSuffix = '' }: Props) {
  return (
    <ul className="photo-grid">
      {photos.map((p) => (
        <li key={p.id}>
          <Link to={`/photos/${p.id}${linkSuffix}`} className="photo-tile" title={p.description ?? p.originalFilename ?? ''}>
            <img src={thumbnailUrl(p.id)} alt={p.description ?? p.originalFilename ?? 'Foto'} loading="lazy" />
            {p.commentCount > 0 && (
              <span className="photo-tile__badge" aria-label={`${p.commentCount} Kommentare`}>
                💬 {p.commentCount}
              </span>
            )}
          </Link>
        </li>
      ))}
    </ul>
  )
}
