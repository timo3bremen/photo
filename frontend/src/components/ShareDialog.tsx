import QRCode from 'qrcode'
import { useEffect, useState } from 'react'
import { api, shareLink, type Album } from '../api'
import { Modal } from './Modal'

interface Props {
  album: Album
  onChange: (album: Album) => void
  onClose: () => void
}

/** Freigabe-Link mit QR-Code erstellen, anzeigen, kopieren, herunterladen oder beenden. */
export function ShareDialog({ album, onChange, onClose }: Props) {
  const [qr, setQr] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [copied, setCopied] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const link = album.shareToken ? shareLink(album.shareToken) : null

  useEffect(() => {
    if (!link) return
    QRCode.toDataURL(link, { width: 480, margin: 2, errorCorrectionLevel: 'M' })
      .then(setQr)
      .catch(() => setError('QR-Code konnte nicht erzeugt werden'))
  }, [link])

  async function run(action: () => Promise<void>) {
    setBusy(true)
    setError(null)
    try {
      await action()
    } catch (err) {
      setError((err as Error).message)
    } finally {
      setBusy(false)
    }
  }

  const share = () => run(async () => onChange(await api.shareAlbum(album.id)))

  const unshare = () =>
    run(async () => {
      if (!window.confirm('Freigabe beenden? Der bisherige Link und QR-Code funktionieren danach nicht mehr.')) return
      await api.unshareAlbum(album.id)
      setQr(null)
      onChange({ ...album, shareToken: null })
    })

  async function copy() {
    if (!link) return
    await navigator.clipboard.writeText(link)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  return (
    <Modal title={`„${album.name}“ teilen`} onClose={onClose}>
      {!link ? (
        <div className="share">
          <p>
            Erstelle einen Link mit QR-Code. Wer ihn hat, kann <strong>alle Fotos dieses Albums</strong> mit
            Beschreibungen und Kommentaren ansehen – ohne Anmeldung und ohne etwas ändern zu können.
          </p>
          {album.type === 'TRIP' && album.placeIds.length > 0 && (
            <p>
              Die <strong>Orte dieses Urlaubs</strong> ({album.placeIds.length}) werden mit geteilt, auch Orte, die du
              später zuordnest.
            </p>
          )}
          <p className="muted">Unterordner und andere Alben bleiben privat. Du kannst die Freigabe jederzeit beenden.</p>
          {error && <p className="error">{error}</p>}
          <div className="form__actions">
            <button type="button" className="button" onClick={onClose}>
              Abbrechen
            </button>
            <button type="button" className="button button--primary" onClick={share} disabled={busy}>
              Link erstellen
            </button>
          </div>
        </div>
      ) : (
        <div className="share">
          <div className="share__qr">{qr ? <img src={qr} alt="QR-Code zum Album" /> : <span className="muted">QR-Code …</span>}</div>

          <div className="share__link">
            <input value={link} readOnly onFocus={(e) => e.target.select()} aria-label="Freigabe-Link" />
            <button type="button" className="button" onClick={copy}>
              {copied ? 'Kopiert ✓' : 'Kopieren'}
            </button>
          </div>

          <p className="muted share__hint">
            Jeder mit diesem Link sieht das Album (nur ansehen). Teile ihn nur mit Leuten, die die Fotos sehen dürfen.
          </p>

          {error && <p className="error">{error}</p>}

          <div className="form__actions share__actions">
            <button type="button" className="button button--danger" onClick={unshare} disabled={busy}>
              Freigabe beenden
            </button>
            {qr && (
              <a className="button" href={qr} download={`QR-${album.name.replace(/[^\p{L}\p{N}_-]+/gu, '_')}.png`}>
                QR-Code herunterladen
              </a>
            )}
            <a className="button" href={link} target="_blank" rel="noreferrer">
              Vorschau
            </a>
          </div>
        </div>
      )}
    </Modal>
  )
}
