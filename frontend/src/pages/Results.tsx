import { useEffect, useState } from 'react'
import ReactApexChart from 'react-apexcharts'
import type { CohortCount, AttritionRow } from '../types/api'

export default function Results() {
  const [counts, setCounts] = useState<CohortCount[]>([])
  const [selected, setSelected] = useState<CohortCount | null>(null)
  const [attrition, setAttrition] = useState<AttritionRow[]>([])
  const [loadingAttrition, setLoadingAttrition] = useState(false)
  const [msg, setMsg] = useState<{ type: 'error'; text: string } | null>(null)
  const [exporting, setExporting] = useState(false)

  const load = () =>
    fetch('/api/results/counts')
      .then(r => r.json())
      .then(d => { if (Array.isArray(d)) setCounts(d) })
      .catch(() => {})

  useEffect(() => { load() }, [])

  async function selectCohort(c: CohortCount) {
    setSelected(c); setLoadingAttrition(true)
    try {
      const r = await fetch(`/api/results/attrition/${c.cohort_definition_id}`)
      const d = await r.json()
      setAttrition(Array.isArray(d) ? d : [])
    } catch {
      setAttrition([])
    } finally {
      setLoadingAttrition(false)
    }
  }

  async function exportCsv() {
    setExporting(true)
    try {
      const params = counts.map(c => `cohort_ids=${c.cohort_definition_id}`).join('&')
      const r = await fetch(`/api/results/export?${params}`)
      if (!r.ok) throw new Error('Export failed')
      const blob = await r.blob()
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url; a.download = 'cohort_export.csv'; a.click()
      URL.revokeObjectURL(url)
    } catch (e: any) {
      setMsg({ type: 'error', text: e.message })
    } finally {
      setExporting(false)
    }
  }

  const baseCount = attrition.length > 0 ? attrition[0]?.person_total ?? 0 : 0
  const chartCategories = attrition.length > 0
    ? ['Qualified (Base)', ...attrition.map(a => a.name)]
    : []
  const chartData = attrition.length > 0
    ? [baseCount, ...attrition.map(a => a.person_count)]
    : []

  const chartOptions = {
    chart: { type: 'bar' as const, toolbar: { show: false } },
    plotOptions: { bar: { horizontal: true, barHeight: '60%' } },
    dataLabels: { enabled: true, formatter: (v: number) => v.toLocaleString() },
    xaxis: {
      categories: chartCategories,
      labels: { formatter: (v: string) => Number(v).toLocaleString() },
    },
    colors: ['#1b3a6b'],
    tooltip: { y: { formatter: (v: number) => v.toLocaleString() + ' subjects' } },
  }

  return (
    <div>
      <h1 className="page-title">Results</h1>

      {msg && <div className={`alert alert-${msg.type}`}>{msg.text}</div>}

      <div className="card">
        <div className="section-header">
          <span className="section-title">Cohort Counts</span>
          <div className="actions">
            <button className="btn btn-secondary btn-sm" onClick={load}>Refresh</button>
            {counts.length > 0 && (
              <button className="btn btn-secondary btn-sm" onClick={exportCsv} disabled={exporting}>
                {exporting ? 'Exporting…' : 'Export CSV'}
              </button>
            )}
          </div>
        </div>

        {counts.length === 0 ? (
          <p style={{ color: '#6b7280', fontSize: 13 }}>
            No cohort results yet. Run generation first.
          </p>
        ) : (
          <table>
            <thead>
              <tr><th>ID</th><th>Cohort Name</th><th>Subjects</th><th>Entries</th><th></th></tr>
            </thead>
            <tbody>
              {counts.map(c => (
                <tr
                  key={c.cohort_definition_id}
                  style={{ background: selected?.cohort_definition_id === c.cohort_definition_id ? '#eff6ff' : undefined }}
                >
                  <td style={{ color: '#6b7280' }}>{c.cohort_definition_id}</td>
                  <td><strong>{c.cohort_name}</strong></td>
                  <td><strong>{c.subject_count.toLocaleString()}</strong></td>
                  <td>{c.entry_count.toLocaleString()}</td>
                  <td>
                    <button className="btn btn-secondary btn-sm" onClick={() => selectCohort(c)}>
                      Attrition
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {selected && (
        <div className="card">
          <div className="section-header">
            <span className="section-title">Attrition — {selected.cohort_name}</span>
          </div>
          {loadingAttrition && <p style={{ color: '#6b7280', fontSize: 13 }}>Loading…</p>}
          {!loadingAttrition && attrition.length === 0 && (
            <div className="alert alert-info">
              No inclusion rule stats for this cohort. Add inclusion rules and regenerate to see attrition.
            </div>
          )}
          {!loadingAttrition && attrition.length > 0 && (
            <ReactApexChart
              type="bar"
              height={Math.max(200, (attrition.length + 1) * 50)}
              options={chartOptions}
              series={[{ name: 'Subjects', data: chartData }]}
            />
          )}
        </div>
      )}
    </div>
  )
}
