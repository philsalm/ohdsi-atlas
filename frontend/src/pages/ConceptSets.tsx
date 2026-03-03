import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import type { ConceptSetSummary } from '../types/api'
import { listConceptSets, createConceptSet, deleteConceptSet } from '../api/conceptSets'

export default function ConceptSets() {
  const [sets, setSets] = useState<ConceptSetSummary[]>([])
  const [loading, setLoading] = useState(true)
  const [creating, setCreating] = useState(false)
  const [newName, setNewName] = useState('')
  const [msg, setMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null)
  const navigate = useNavigate()

  async function load() {
    try {
      const data = await listConceptSets()
      setSets(data)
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
      const cs = await createConceptSet(newName.trim())
      setNewName('')
      navigate(`/concept-sets/${cs.concept_set_id}`)
    } catch (e: any) {
      setMsg({ type: 'error', text: e.message })
    } finally {
      setCreating(false)
    }
  }

  async function remove(id: number, name: string) {
    if (!confirm(`Delete concept set "${name}"?`)) return
    try {
      await deleteConceptSet(id)
      setSets(prev => prev.filter(s => s.concept_set_id !== id))
    } catch (e: any) {
      setMsg({ type: 'error', text: e.message })
    }
  }

  return (
    <div>
      <h1 className="page-title">Concept Sets</h1>
      {msg && <div className={`alert alert-${msg.type}`}>{msg.text}</div>}

      <div className="card">
        <div className="section-header"><span className="section-title">Create New Concept Set</span></div>
        <div style={{ display: 'flex', gap: 10 }}>
          <input
            type="text"
            placeholder="Concept set name…"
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
        ) : sets.length === 0 ? (
          <div style={{ padding: 16, color: '#6b7280', fontSize: 13 }}>
            No concept sets yet. Create one above.
          </div>
        ) : (
          <table>
            <thead>
              <tr><th>ID</th><th>Name</th><th>Updated</th><th></th></tr>
            </thead>
            <tbody>
              {sets.map(s => (
                <tr key={s.concept_set_id}>
                  <td style={{ color: '#6b7280' }}>{s.concept_set_id}</td>
                  <td>
                    <button
                      style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#1b3a6b', fontWeight: 500, fontSize: 13, textAlign: 'left', padding: 0 }}
                      onClick={() => navigate(`/concept-sets/${s.concept_set_id}`)}
                    >
                      {s.name}
                    </button>
                  </td>
                  <td style={{ color: '#6b7280', fontSize: 12 }}>
                    {s.updated_at ? new Date(s.updated_at).toLocaleString() : '—'}
                  </td>
                  <td>
                    <div className="actions">
                      <button className="btn btn-secondary btn-sm" onClick={() => navigate(`/concept-sets/${s.concept_set_id}`)}>
                        Edit
                      </button>
                      <button className="btn btn-danger btn-sm" onClick={() => remove(s.concept_set_id, s.name)}>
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
