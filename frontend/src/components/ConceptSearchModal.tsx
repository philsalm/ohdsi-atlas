import { useRef, useState } from 'react'
import { searchConcepts } from '../api/vocabulary'
import type { Concept } from '../types/api'

interface Props {
  onSelect: (concept: { concept_id: number; concept_name: string; domain_id: string; vocabulary_id: string }) => void
  onClose: () => void
}

export default function ConceptSearchModal({ onSelect, onClose }: Props) {
  const [query, setQuery] = useState('')
  const [results, setResults] = useState<Concept[]>([])
  const [loading, setLoading] = useState(false)
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  function handleInput(val: string) {
    setQuery(val)
    if (debounceRef.current) clearTimeout(debounceRef.current)
    if (!val.trim()) { setResults([]); return }
    debounceRef.current = setTimeout(async () => {
      setLoading(true)
      try {
        const data = await searchConcepts({ q: val, limit: 50 })
        setResults(data)
      } catch {
        setResults([])
      } finally {
        setLoading(false)
      }
    }, 300)
  }

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal" onClick={e => e.stopPropagation()}>
        <div className="modal-title">Search Concepts</div>
        <input
          type="text"
          placeholder="Type concept name…"
          value={query}
          onChange={e => handleInput(e.target.value)}
          autoFocus
          style={{ width: '100%', border: '1px solid #d0d5dd', borderRadius: 6, padding: '8px 10px', fontSize: 13, marginBottom: 12 }}
        />
        {loading && <div style={{ color: '#6b7280', fontSize: 13 }}>Searching…</div>}
        {!loading && results.length === 0 && query && (
          <div style={{ color: '#6b7280', fontSize: 13 }}>No results.</div>
        )}
        {results.length > 0 && (
          <div style={{ maxHeight: 380, overflow: 'auto', border: '1px solid #e5e7eb', borderRadius: 6 }}>
            <table>
              <thead>
                <tr><th>ID</th><th>Name</th><th>Domain</th><th>Vocabulary</th></tr>
              </thead>
              <tbody>
                {results.map(c => (
                  <tr
                    key={c.concept_id}
                    style={{ cursor: 'pointer' }}
                    onClick={() => onSelect(c)}
                  >
                    <td style={{ fontSize: 12, color: '#6b7280' }}>{c.concept_id}</td>
                    <td><strong>{c.concept_name}</strong></td>
                    <td>
                      <span className={`badge badge-${c.domain_id?.split(' ')[0]}`}>
                        {c.domain_id}
                      </span>
                    </td>
                    <td style={{ fontSize: 12 }}>{c.vocabulary_id}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <div className="modal-footer">
          <button className="btn btn-secondary" onClick={onClose}>Cancel</button>
        </div>
      </div>
    </div>
  )
}
