import { useEffect, useRef, useState } from 'react'
import type { Concept, ConceptDetail, ConceptAncestorRow } from '../types/api'
import { searchConcepts, getConcept, getDescendants } from '../api/vocabulary'

export default function Vocabulary() {
  const [query, setQuery] = useState('')
  const [domainFilter, setDomainFilter] = useState('')
  const [results, setResults] = useState<Concept[]>([])
  const [loading, setLoading] = useState(false)
  const [selected, setSelected] = useState<ConceptDetail | null>(null)
  const [descendants, setDescendants] = useState<ConceptAncestorRow[]>([])
  const [loadingDetail, setLoadingDetail] = useState(false)
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  const domains = [
    'Condition', 'Drug', 'Measurement', 'Observation', 'Procedure',
    'Visit', 'Device', 'Spec Anatomic Site',
  ]

  function triggerSearch(q: string, domain: string) {
    if (debounceRef.current) clearTimeout(debounceRef.current)
    debounceRef.current = setTimeout(async () => {
      if (!q.trim() && !domain) { setResults([]); return }
      setLoading(true)
      try {
        const data = await searchConcepts({ q, domain_id: domain || undefined, limit: 100 })
        setResults(data)
      } catch {
        setResults([])
      } finally {
        setLoading(false)
      }
    }, 300)
  }

  function handleQuery(val: string) {
    setQuery(val)
    triggerSearch(val, domainFilter)
  }

  function handleDomain(val: string) {
    setDomainFilter(val)
    triggerSearch(query, val)
  }

  async function selectConcept(c: Concept) {
    setLoadingDetail(true)
    try {
      const [detail, descs] = await Promise.all([
        getConcept(c.concept_id),
        getDescendants(c.concept_id),
      ])
      setSelected(detail)
      setDescendants(descs)
    } catch {
      setSelected(c as ConceptDetail)
      setDescendants([])
    } finally {
      setLoadingDetail(false)
    }
  }

  return (
    <div>
      <h1 className="page-title">Vocabulary Search</h1>
      <div className="two-panel">
        {/* Left panel: search + results */}
        <div>
          <div className="card" style={{ marginBottom: 0 }}>
            <div className="form-group" style={{ marginBottom: 10 }}>
              <label>Search</label>
              <input
                type="text"
                placeholder="Type concept name (e.g. diabetes, metformin)…"
                value={query}
                onChange={e => handleQuery(e.target.value)}
                autoFocus
              />
            </div>
            <div className="form-group">
              <label>Domain Filter</label>
              <select value={domainFilter} onChange={e => handleDomain(e.target.value)}>
                <option value="">All Domains</option>
                {domains.map(d => <option key={d} value={d}>{d}</option>)}
              </select>
            </div>
          </div>

          <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
            {loading && <div style={{ padding: 16, color: '#6b7280', fontSize: 13 }}>Searching…</div>}
            {!loading && results.length === 0 && query && (
              <div style={{ padding: 16, color: '#6b7280', fontSize: 13 }}>No results found.</div>
            )}
            {!loading && results.length === 0 && !query && (
              <div style={{ padding: 16, color: '#6b7280', fontSize: 13 }}>
                Enter a search term to find concepts.
              </div>
            )}
            {results.length > 0 && (
              <table>
                <thead>
                  <tr>
                    <th>ID</th><th>Concept Name</th><th>Domain</th><th>Vocabulary</th>
                  </tr>
                </thead>
                <tbody>
                  {results.map(c => (
                    <tr
                      key={c.concept_id}
                      style={{ cursor: 'pointer', background: selected?.concept_id === c.concept_id ? '#eff6ff' : undefined }}
                      onClick={() => selectConcept(c)}
                    >
                      <td style={{ color: '#6b7280', fontSize: 12 }}>{c.concept_id}</td>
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
            )}
          </div>
        </div>

        {/* Right panel: concept detail */}
        <div>
          {!selected && (
            <div className="card" style={{ color: '#6b7280', fontSize: 13 }}>
              Click a concept to see details and descendants.
            </div>
          )}
          {loadingDetail && <div className="card" style={{ color: '#6b7280', fontSize: 13 }}>Loading…</div>}
          {selected && !loadingDetail && (
            <>
              <div className="card">
                <div className="section-header">
                  <span className="section-title">{selected.concept_name}</span>
                </div>
                <table style={{ marginBottom: 8 }}>
                  <tbody>
                    <tr><td style={{ fontWeight: 500, width: 140 }}>Concept ID</td><td>{selected.concept_id}</td></tr>
                    <tr><td style={{ fontWeight: 500 }}>Domain</td><td>{selected.domain_id}</td></tr>
                    <tr><td style={{ fontWeight: 500 }}>Vocabulary</td><td>{selected.vocabulary_id}</td></tr>
                    <tr><td style={{ fontWeight: 500 }}>Code</td><td>{selected.concept_code}</td></tr>
                    <tr><td style={{ fontWeight: 500 }}>Standard</td><td>{selected.standard_concept === 'S' ? 'Yes' : 'No'}</td></tr>
                    {selected.valid_start_date && (
                      <tr><td style={{ fontWeight: 500 }}>Valid</td><td>{selected.valid_start_date} – {selected.valid_end_date}</td></tr>
                    )}
                  </tbody>
                </table>
              </div>

              <div className="card">
                <div className="section-title" style={{ marginBottom: 12 }}>
                  Descendants ({descendants.length})
                </div>
                {descendants.length === 0 ? (
                  <p style={{ color: '#6b7280', fontSize: 13 }}>No descendants found.</p>
                ) : (
                  <table>
                    <thead>
                      <tr><th>ID</th><th>Name</th><th>Levels</th></tr>
                    </thead>
                    <tbody>
                      {descendants.slice(0, 50).map(d => (
                        <tr key={d.descendant_concept_id} style={{ cursor: 'pointer' }} onClick={() => selectConcept({ concept_id: d.descendant_concept_id, concept_name: d.concept_name, domain_id: d.domain_id, vocabulary_id: d.vocabulary_id, standard_concept: 'S', concept_code: '' })}>
                          <td style={{ fontSize: 12, color: '#6b7280' }}>{d.descendant_concept_id}</td>
                          <td>{d.concept_name}</td>
                          <td style={{ fontSize: 12 }}>{d.min_levels_of_separation}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  )
}
