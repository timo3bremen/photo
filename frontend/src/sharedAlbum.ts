import { useParams } from 'react-router'
import { publicApi, type PublicAlbum } from './api'
import { useLoad } from './util'

/**
 * Lädt das geteilte Album und, falls die Adresse einen Ort enthält (/s/:token/places/:placeId),
 * diesen Ort des geteilten Urlaubs. `album` ist das, was angezeigt wird, `base` dessen Adresse.
 */
export function useSharedAlbum() {
  const params = useParams()
  const token = params.token ?? ''
  const placeId = params.placeId ? Number(params.placeId) : null
  const { data, error } = useLoad(
    async () => ({
      key: `${token}/${placeId}`,
      shared: await publicApi.album(token),
      place: placeId === null ? null : await publicApi.place(token, placeId),
    }),
    [token, placeId],
  )
  // Beim Wechsel zwischen Urlaub und Ort nicht kurz die alten Fotos zeigen.
  const current = data?.key === `${token}/${placeId}` ? data : null
  const album: PublicAlbum | null = current ? (current.place ?? current.shared) : null
  const base = placeId === null ? `/s/${token}` : `/s/${token}/places/${placeId}`
  return { token, placeId, shared: current?.shared ?? null, album, base, error }
}
