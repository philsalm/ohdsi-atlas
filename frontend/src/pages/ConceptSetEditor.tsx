import { useEffect, useState } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import type { ConceptSetItemAPI } from '../types/api'
import { getConceptSet, replaceItems } from '../api/conceptSets'
import ConceptSearchModal from '../components/ConceptSearchModal'

export default function ConceptSetEditor() {
  const { id } = useParams<{ id: string }>()
  const csId = Number(id)
  const navigate = useNavigate()

  const [name, setName] = useState('')
  const [items, setItems] = useState<ConceptSetItemAPI[]>([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [showSearch, setShowSearch] = useState(false)
  const [msg, setMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null)

  useEffect(() => {
    async function load() {
      try {
        const cs = await getConceptSet(csId)
        setName(cs.name)
        setItems(cs.items)
      } catch (e: any) {
        setMsg({ type: 'error', text: e.message })
      } finally {
        setLoading(false)
      }
    }
    load()
  }, [csId])

  function addConcept(c: { concept_id: number; concept_name: string; domain_id: string; vocabulary_id: string }) {
    if (items.find(i => i.concept_id === c.concept_id)) return
    setItems(prev => [
      ...prev,
      {
        concept_id: c.concept_id,
        concept_name: c.concept_name,
        domain_id: c.domain_id,
        vocabulary_id: c.vocabulary_id,
        is_excluded: false,
        include_descendants: false,
        include_mapped: false,
      },
    ])
  }

  function removeItem(conceptId: number) {
    setItems(prev => prev.filter(i => i.concept_id !== conceptId))
  }

  function toggleField(conceptId: number, field: 'is_excluded' | 'include_descendants' | 'include_mapped') {
    setItems(prev => prev.map(i =>
      i.concept_id === conceptId ? { ...i, [field]: !i[field] } : i
    ))
  }

  async function save() {
    setSaving(true); setMsg(null)
    try {
      await replaceItems(csId, items)
      setMsg({ type: 'success', text: 'Concept set saved.' })
    } catch (e: any) {
      setMsg({ type: 'error', text: e.message })
    } finally {
      setSaving(false) }
  }

  if (loading) return <div style={{ padding: 20, color: '#6b7280' }}>Loading…</div>

  return (
    <div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 20 }}>
        <button className="btn btn-secondary btn-sm" onClick={() => navigate('/concept-sets')}>← Back</button>
        <h1 className="page-title" style={{ margin: 0 }}>Concept Set: {name}</h1>
      </div>

      {msg && <div className={`alert alert-${msg.type}`}>{msg.text}</div>}

      <div className="card">
        <div className="section-header">
          <span className="section-title">Concepts ({items.length})</span>
          <div className="actions">
            <button className="btn btn-primary btn-sm" onClick={() => setShowSearch(true)}>
              + Add Concept
            </button>
            <button className="btn btn-success btn-sm" onClick={save} disabled={saving}>
              {saving && <span className="spinner" />}
              Save
            </button>
          </div>
        </div>

        {items.length === 0 ? (
          <p style={{ color: '#6b7280', fontSize: 13 }}>
            No concepts yet. Click "Add Concept" to search and add.
          </p>
        ) : (
          <table>
            <thead>
              <tr>
                <th>Concept ID</th>
                <th>Name</th>
                <th>Domain</th>
                <th>Vocabulary</th>
                <th>Include Descendants</th>
                <th>Exclude</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {items.map(item => (
                <tr key={item.concept_id} style={{ background: item.is_excluded ? '#fff7f7' : undefined }}>
                  <td style={{ color: '#6b7280', fontSize: 12 }}>{item.concept_id}</td>
                  <td style={{ textDecoration: item.is_excluded ? 'line-through' : undefined }}>
                    <strong>{item.concept_name || item.concept_id}</strong>
                  </td>
                  <td>
                    <span className={`badge badge-${item.domain_id?.split(' ')[0]}`}>
                      {item.domain_id}
                    </span>
                  </td>
                  <td style={{ fontSize: 12 }}>{item.vocabulary_id}</td>
                  <td style={{ textAlign: 'center' }}>
                    <input
                      type="checkbox"
                      checked={item.include_descendants}
                      onChange={() => toggleField(item.concept_id, 'include_descendants')}
                    />
                  </td>
                  <td style={{ textAlign: 'center' }}>
                    <input
                      type="checkbox"
                      checked={item.is_excluded}
                      onChange={() => toggleField(item.concept_id, 'is_excluded')}
                    />
                  </td>
                  <td>
                    <button className="btn btn-danger btn-sm" onClick={() => removeItem(item.concept_id)}>
                      Remove
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {showSearch && (
        <ConceptSearchModal
          onSelect={c => { addConcept(c); setShowSearch(false) }}
          onClose={() => setShowSearch(false)}
        />
      )}
    </div>
  )
}
