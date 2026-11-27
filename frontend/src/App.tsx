import './App.css'
import { BackendStatus } from './BackendStatus'

function App() {
  return (
    <div className="app">
      <header className="app-header">
        <h1>Fotos</h1>
      </header>

      <main className="app-main">
        <section className="placeholder">
          <h2>Bald gibt es hier deine Alben</h2>
          <p>
            Ordner, Urlaube und Orte – mit Beschreibungen und Kommentaren zu jedem Bild.
          </p>
        </section>
      </main>

      <footer className="app-footer">
        <BackendStatus />
      </footer>
    </div>
  )
}

export default App
