import { Link } from 'react-router'

/** Was das Raster von einem Foto braucht – passt für eigene und für freigegebene Fotos. */
export interface GridPhoto {
  id: number
  description: string | null
  commentCount: number
}

interface Props {
  photos: GridPhoto[]
  thumbUrl: (photoId: number) => string
  linkTo: (photoId: number) => string
}

export function PhotoGrid({ photos, thumbUrl, linkTo }: Props) {
  return (
    <ul className="photo-grid">
      {photos.map((p) => (
        <li key={p.id} className="photo-grid__item">
          <Link to={linkTo(p.id)} className="photo-tile">
            <img src={thumbUrl(p.id)} alt={p.description ?? 'Foto'} loading="lazy" />
            {p.commentCount > 0 && (
              <span className="photo-tile__badge" aria-label={`${p.commentCount} Kommentare`}>
                💬 {p.commentCount}
              </span>
            )}
          </Link>
          {p.description && (
            <p className="photo-caption" title={p.description}>
              {p.description}
            </p>
          )}
        </li>
      ))}
    </ul>
  )
}
