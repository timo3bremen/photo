import { useEffect, useState } from 'react'
import { API_URL, apiGet } from './api'

type Status = 'checking' | 'ok' | 'down'

const LABELS: Record<Status, string> = {
  checking: 'Backend wird geprüft …',
  ok: 'Backend erreichbar',
  down: 'Backend nicht erreichbar',
}

export function BackendStatus() {
  const [status, setStatus] = useState<Status>('checking')

  useEffect(() => {
    apiGet<{ status: string }>('/api/health')
      .then((r) => setStatus(r.status === 'ok' ? 'ok' : 'down'))
      .catch(() => setStatus('down'))
  }, [])

  return (
    <p className={`backend-status backend-status--${status}`} title={API_URL}>
      <span className="backend-status__dot" aria-hidden="true" />
      {LABELS[status]}
    </p>
  )
}
