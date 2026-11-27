import { useEffect, useState } from 'react'
import { API_URL, health } from './api'

type Status = 'checking' | 'ok' | 'down'

const LABELS: Record<Status, string> = {
  checking: 'Backend wird geprüft …',
  ok: 'Backend erreichbar',
  down: 'Backend nicht erreichbar',
}

export function BackendStatus() {
  const [status, setStatus] = useState<Status>('checking')

  useEffect(() => {
    health().then((ok) => setStatus(ok ? 'ok' : 'down'))
  }, [])

  return (
    <p className={`backend-status backend-status--${status}`} title={API_URL}>
      <span className="backend-status__dot" aria-hidden="true" />
      {LABELS[status]}
    </p>
  )
}
