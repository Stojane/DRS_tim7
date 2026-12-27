import { useEffect, useState } from 'react'
import api, { errorMessage } from '../api/client'
import Page from '../components/Page'
import './admin-report.css'

const TOTALS = [
  ['authors', 'Autori'],
  ['fishermen', 'Ribolovci'],
  ['locations', 'Lokacije'],
  ['catches', 'Ulovi'],
]

export default function AdminReport() {
  const [stats, setStats] = useState(null)
  const [statsError, setStatsError] = useState('')
  const [downloadError, setDownloadError] = useState('')
  const [downloading, setDownloading] = useState(false)

  useEffect(() => {
    const controller = new AbortController()
    api.get('/admin/stats', { signal: controller.signal })
      .then(({ data }) => setStats(data))
      .catch(err => {
        if (!controller.signal.aborted) setStatsError(errorMessage(err))
      })
    return () => controller.abort()
  }, [])

  async function download() {
    setDownloadError('')
    setDownloading(true)
    try {
      const { data } = await api.get('/admin/report', { responseType: 'blob' })
      const url = URL.createObjectURL(data)
      const link = document.createElement('a')
      link.href = url
      link.download = 'izvestaj.pdf'
      document.body.append(link)
      link.click()
      link.remove()
      setTimeout(() => URL.revokeObjectURL(url), 1000)
    } catch (err) {
      const data = err.response?.data
      let message = 'Preuzimanje PDF izveštaja nije uspelo.'
      if (data instanceof Blob && data.type.includes('application/json')) {
        const body = await data.text().then(JSON.parse).catch(() => null)
        if (body?.message) message = body.message
      }
      setDownloadError(message)
    } finally {
      setDownloading(false)
    }
  }

  return (
    <Page title="Izveštaj" actions={
      <button type="button" className="btn on-dark" disabled={downloading} onClick={download}>
        {downloading ? 'Izrada PDF-a…' : 'Preuzmi izveštaj'}
      </button>
    }>
      {downloadError && <div className="alert alert-error" role="alert">{downloadError}</div>}
      {statsError && <div className="alert alert-error" role="alert">{statsError}</div>}
      {!stats && !statsError && <p role="status">Učitavanje statistike…</p>}
      {downloading && <p role="status">Priprema se PDF izveštaj.</p>}
      {stats && (
        <dl className="admin-stats" aria-label="Statistika platforme">
          {TOTALS.map(([key, label]) => (
            <div className="card" key={key}>
              <dt>{label}</dt>
              <dd>{stats[key].toLocaleString('sr-Latn-RS')}</dd>
            </div>
          ))}
        </dl>
      )}
    </Page>
  )
}
