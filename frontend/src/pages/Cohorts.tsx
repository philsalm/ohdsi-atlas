import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import type { CohortDefSummary } from '../types/api'
import { listDefinitions, createDefinition, deleteDefinition } from '../api/definitions'

export default function Cohorts() {
  const [defs, setDefs] = useState<CohortDefSummary[]>([])
  const [loading, setLoading] = useState(true)
  const [newName, setNewName] = useState('')
  const [creating, setCreating] = useState(false)
  const [msg, setMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null)
  const navigate = useNavigate()

  async function load() {
    try {
      const data = await listDefinitions()
      setDefs(data)
    } catch (e: any) {
      setMsg({ type: 'error', text: e.message })
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { load() }, [])

  async function create() {
    if (!newName.trim()) return
    setCreating(true); setMsg(null)
    try {
      const def = await createDefinition(newName.trim())
      navigate(`/cohorts/${def.cohort_id}`)
    } catch (e: any) {
      setMsg({ type: 'error', text: e.message })
    } finally {
      setCreating(false)
    }
  }

  async function remove(id: number, name: string) {
    if (!confirm(`Delete cohort definition "${name}"?`)) return
    try {
      await deleteDefinition(id)
      setDefs(prev => prev.filter(d => d.cohort_id !== id))
    } catch (e: any) {
      setMsg({ type: 'error', text: e.message })
    }
  }

  return (
    <div>
      <h1 className="page-title">Cohort Definitions</h1>
      {msg && <div className={`alert alert-${msg.type}`}>{msg.text}</div>}

      <div className="card">
        <div className="section-header"><span className="section-title">Create New Cohort</span></div>
        <div style={{ display: 'flex', gap: 10 }}>
          <input
            type="text"
            placeholder="Cohort definition name…"
            value={newName}
            onChange={e => setNewName(e.target.value)}
            onKeyDown={e => e.key === 'Enter' && create()}
            style={{ flex: 1, border: '1px solid #d0d5dd', borderRadius: 6, padding: '8px 10px', fontSize: 13 }}
          />
          <button className="btn btn-primary" onClick={create} disabled={creating || !newName.trim()}>
            {creating && <span className="spinner" />}
            Create
          </button>
        </div>
      </div>

      <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
        {loading ? (
          <div style={{ padding: 16, color: '#6b7280', fontSize: 13 }}>Loading…</div>
        ) : defs.length === 0 ? (
          <div style={{ padding: 16, color: '#6b7280', fontSize: 13 }}>
            No cohort definitions yet. Create one above.
          </div>
        ) : (
          <table>
            <thead>
              <tr><th>ID</th><th>Name</th><th>Description</th><th>Updated</th><th></th></tr>
            </thead>
            <tbody>
              {defs.map(d => (
                <tr key={d.cohort_id}>
                  <td style={{ color: '#6b7280' }}>{d.cohort_id}</td>
                  <td>
                    <button
                      style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#1b3a6b', fontWeight: 500, fontSize: 13, textAlign: 'left', padding: 0 }}
                      onClick={() => navigate(`/cohorts/${d.cohort_id}`)}
                    >
                      {d.name}
                    </button>
                  </td>
                  <td style={{ color: '#6b7280', fontSize: 12 }}>{d.description || '—'}</td>
                  <td style={{ color: '#6b7280', fontSize: 12 }}>
                    {d.updated_at ? new Date(d.updated_at).toLocaleString() : '—'}
                  </td>
                  <td>
                    <div className="actions">
                      <button className="btn btn-secondary btn-sm" onClick={() => navigate(`/cohorts/${d.cohort_id}`)}>
                        Edit
                      </button>
                      <button className="btn btn-danger btn-sm" onClick={() => remove(d.cohort_id, d.name)}>
                        Delete
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  )
}
