import { useEffect, useState } from 'react'
import './App.css'

function App() {
  const [status, setStatus] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    fetch('/api/health')
      .then((res) => {
        if (!res.ok) throw new Error(`Request failed: ${res.status}`)
        return res.json()
      })
      .then((data) => setStatus(data.status))
      .catch((err) => setError(err instanceof Error ? err.message : 'Health check failed'))
  }, [])

  return (
    <main style={{ maxWidth: 480, margin: '4rem auto', fontFamily: 'sans-serif' }}>
      <h1>dlt-sandbox</h1>
      <p>Frontend (Vite + React + TS) talking to the Express + Prisma backend.</p>
      <p>
        Backend status:{' '}
        {error ? <span style={{ color: 'crimson' }}>{error}</span> : status ?? 'checking...'}
      </p>
    </main>
  )
}

export default App
