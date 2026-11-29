import { useMemo } from 'react'
import { Link, useSearchParams } from 'react-router'
import { api, thumbnailUrl } from '../api'
import { GridToolbar } from '../components/GridToolbar'
import { PhotoGrid } from '../components/PhotoGrid'
import { RESTORE_SCROLL } from '../scroll'
import { UploadButton } from '../components/UploadButton'
import { sortByDate, useSortOrder } from '../sorting'
import { useLoad } from '../util'

/** Alle Fotos oder nur die ohne Album (?unsorted=1). */
export function PhotosPage() {
  const [params] = useSearchParams()
  const unsorted = params.has('unsorted')
  const { data, error, reload } = useLoad(() => api.photos(unsorted), [unsorted])
  const [order, setOrder] = useSortOrder()
  const photos = useMemo(() => (data ? sortByDate(data, order) : null), [data, order])

  return (
    <>
      <Link to="/" state={RESTORE_SCROLL} className="back-link">
        ← Alben
      </Link>
      <div className="page-header">
        <div>
          <h1>{unsorted ? 'Unsortiert' : 'Alle Fotos'}</h1>
          {unsorted && <p className="muted">Fotos, die noch in keinem Album liegen.</p>}
        </div>
        <div className="page-header__actions">
          <UploadButton onUploaded={reload} />
        </div>
      </div>

      {error && <p className="error">{error}</p>}
      {!photos ? (
        <p className="muted">Lädt …</p>
      ) : photos.length === 0 ? (
        <p className="muted">{unsorted ? 'Alles einsortiert.' : 'Noch keine Fotos hochgeladen.'}</p>
      ) : (
        <>
          <GridToolbar photos={photos} order={order} onChange={setOrder} />
          <PhotoGrid
            photos={photos}
            thumbUrl={thumbnailUrl}
            linkTo={(id) => `/photos/${id}${unsorted ? '?from=unsorted' : '?from=all'}`}
            actions={{ onChanged: reload }}
          />
        </>
      )}
    </>
  )
}
