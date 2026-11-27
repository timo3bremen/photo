/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** Basis-URL des Backends, z. B. https://photo-api.example.de */
  readonly VITE_API_URL?: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
