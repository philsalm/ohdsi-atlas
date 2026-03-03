import { useEffect, useRef, useState } from 'react'
import type { CohortDefSummary, GenerationJob } from '../types/api'
import { listDefinitions } from '../api/definitions'
import { startGeneration, getJobStatus } from '../api/generation'

export default function Generate() {
  const [defs, setDefs] = useState<CohortDefSummary[]>([])
  const [selected, setSelected] = useState<Set<number>>(new Set())
  const [job, setJob] = useState<GenerationJob | null>(null)
  const [running, setRunning] = useState(false)
  const [msg, setMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null)
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null)

  useEffect(() => {
    listDefinitions().then(setDefs).catch(() => {})
    return () => { if (pollRef.current) clearInterval(pollRef.current) }
  }, [])

  function toggle(id: number) {
    setSelected(prev => {
      const next = new Set(prev)
      next.has(id) ? next.delete(id) : next.add(id)
      return next
    })
  }

  function toggleAll() {
    setSelected(prev => prev.size === defs.length ? new Set() : new Set(defs.map(d => d.cohort_id)))
  }

  async function generate() {
    setRunning(true); setMsg(null); setJob(null)
    try {
      const j = await startGeneration(Array.from(selected))
      setJob(j)
      pollRef.current = setInterval(async () => {
        const pj = await getJobStatus(j.job_id)
        setJob(pj)
        if (pj.status !== 'running') {
          clearInterval(pollRef.current!)
          setRunning(false)
          setMsg(pj.status === 'completed'
            ? { type: 'success', text: `Generation complete.${pj.errors.length > 0 ? ` ${pj.errors.length} error(s).` : ''}` }
            : { type: 'error', text: `Generation failed. ${pj.errors.join(' | ')}` }
          )
        }
      }, 2000)
    } catch (e: any) {
      setMsg({ type: 'error', text: e.message })
      setRunning(false)
    }
  }

  const progress = job ? Math.round((job.completed / Math.max(job.total, 1)) * 100) : 0

  return (
    <div>
      <h1 className="page-title">Generate Cohorts</h1>

      {msg && <div className={`alert alert-${msg.type}`}>{msg.text}</div>}

      <div className="card">
        <div className="section-header">
          <span className="section-title">Select Cohorts to Generate</span>
          {defs.length > 0 && (
            <button className="btn btn-secondary btn-sm" onClick={toggleAll}>
              {selected.size === defs.length ? 'Deselect All' : 'Select All'}
            </button>
          )}
        </div>

        {defs.length === 0 ? (
          <p style={{ color: '#6b7280', fontSize: 13 }}>
            No cohort definitions found. Create some in Cohort Definitions.
          </p>
        ) : (
          <table>
            <thead>
              <tr><th style={{ width: 40 }}></th><th>ID</th><th>Name</th><th>Description</th></tr>
            </thead>
            <tbody>
              {defs.map(d => (
                <tr key={d.cohort_id} style={{ cursor: 'pointer' }} onClick={() => toggle(d.cohort_id)}>
                  <td>
                    <input type="checkbox" checked={selected.has(d.cohort_id)} onChange={() => toggle(d.cohort_id)} onClick={e => e.stopPropagation()} />
                  </td>
                  <td style={{ color: '#6b7280' }}>{d.cohort_id}</td>
                  <td><strong>{d.name}</strong></td>
                  <td style={{ color: '#6b7280', fontSize: 12 }}>{d.description || '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}

        <div style={{ marginTop: 16 }}>
          <button className="btn btn-primary" onClick={generate} disabled={running || selected.size === 0}>
            {running && <span className="spinner" />}
            Generate Selected ({selected.size})
          </button>
        </div>
      </div>

      {job && (
        <div className="card">
          <div className="section-header">
            <span className="section-title">Generation Progress</span>
            <span className={`badge badge-${job.status}`}>{job.status}</span>
          </div>
          <div style={{ marginBottom: 10, fontSize: 13, color: '#6b7280' }}>
            {job.current_cohort ? `Processing: ${job.current_cohort}` : ''}
            {!job.current_cohort && job.status !== 'running' ? 'Done' : ''}
          </div>
          <div className="progress-bar" style={{ marginBottom: 8 }}>
            <div className="progress-fill" style={{ width: `${progress}%` }} />
          </div>
          <div style={{ fontSize: 13, color: '#6b7280' }}>
            {job.completed} / {job.total} cohorts processed ({progress}%)
          </div>
          {job.errors.length > 0 && (
            <div style={{ marginTop: 12 }}>
              {job.errors.map((e, i) => (
                <div key={i} className="alert alert-error" style={{ marginBottom: 6 }}>{e}</div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  )
}
