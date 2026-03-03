import { useEffect, useState } from 'react'

interface Warehouse { id: string; name: string; http_path: string; state: string | null }

export default function Configure() {
  const [warehouses, setWarehouses] = useState<Warehouse[]>([])
  const [catalogs, setCatalogs] = useState<string[]>([])
  const [cdmSchemas, setCdmSchemas] = useState<string[]>([])
  const [targetSchemas, setTargetSchemas] = useState<string[]>([])

  const [form, setForm] = useState({
    cdm_catalog: '', cdm_schema: '', target_catalog: '', target_schema: '',
    warehouse_id: '', http_path: '',
  })
  const [loading, setLoading] = useState(false)
  const [initLoading, setInitLoading] = useState(false)
  const [msg, setMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null)

  useEffect(() => {
    fetch('/api/configure').then(r => r.json()).then(d => {
      setForm({
        cdm_catalog: d.cdm_catalog || '',
        cdm_schema: d.cdm_schema || '',
        target_catalog: d.target_catalog || '',
        target_schema: d.target_schema || '',
        warehouse_id: d.warehouse_id || '',
        http_path: d.http_path || '',
      })
    })
    fetch('/api/workspace/warehouses')
      .then(r => r.json())
      .then(d => { if (Array.isArray(d)) setWarehouses(d) })
      .catch(() => {})
  }, [])

  async function handleWarehouseChange(id: string) {
    const wh = warehouses.find(w => w.id === id)
    const http_path = wh?.http_path || ''
    setForm(f => ({ ...f, warehouse_id: id, http_path }))
    if (!http_path) return
    await fetch('/api/configure', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...form, warehouse_id: id, http_path }),
    }).catch(() => {})
    fetch('/api/workspace/catalogs')
      .then(r => r.json())
      .then(d => { if (Array.isArray(d)) setCatalogs(d) })
      .catch(() => {})
  }

  useEffect(() => {
    if (!form.cdm_catalog) return
    fetch(`/api/workspace/schemas?catalog=${encodeURIComponent(form.cdm_catalog)}`)
      .then(r => r.json())
      .then(d => { if (Array.isArray(d)) setCdmSchemas(d) })
      .catch(() => {})
  }, [form.cdm_catalog])

  useEffect(() => {
    if (!form.target_catalog) return
    fetch(`/api/workspace/schemas?catalog=${encodeURIComponent(form.target_catalog)}`)
      .then(r => r.json())
      .then(d => { if (Array.isArray(d)) setTargetSchemas(d) })
      .catch(() => {})
  }, [form.target_catalog])

  async function save() {
    setLoading(true); setMsg(null)
    try {
      const r = await fetch('/api/configure', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(form),
      })
      if (!r.ok) throw new Error(await r.text())
      setMsg({ type: 'success', text: 'Configuration saved.' })
    } catch (e: any) {
      setMsg({ type: 'error', text: e.message })
    } finally { setLoading(false) }
  }

  async function initTables() {
    setInitLoading(true); setMsg(null)
    try {
      const r = await fetch('/api/atlas_tables/create', { method: 'POST' })
      const d = await r.json()
      if (!r.ok) throw new Error(JSON.stringify(d.detail || d))
      setMsg({ type: 'success', text: `Tables initialized: ${d.tables_created?.length ?? 0} tables ready.` })
    } catch (e: any) {
      setMsg({ type: 'error', text: e.message })
    } finally { setInitLoading(false) }
  }

  return (
    <div>
      <h1 className="page-title">Configure</h1>

      {msg && <div className={`alert alert-${msg.type}`}>{msg.text}</div>}

      <div className="card">
        <div className="section-header"><span className="section-title">SQL Warehouse</span></div>
        <div className="form-grid" style={{ gridTemplateColumns: '1fr' }}>
          <div className="form-group">
            <label>SQL Warehouse</label>
            <select value={form.warehouse_id} onChange={e => handleWarehouseChange(e.target.value)}>
              <option value="">-- select warehouse --</option>
              {warehouses.map(w => (
                <option key={w.id} value={w.id}>{w.name} {w.state ? `(${w.state})` : ''}</option>
              ))}
            </select>
          </div>
        </div>
      </div>

      <div className="card">
        <div className="section-header"><span className="section-title">OMOP CDM Source</span></div>
        <div className="form-grid">
          <div className="form-group">
            <label>CDM Catalog</label>
            <select value={form.cdm_catalog} onChange={e => setForm(f => ({ ...f, cdm_catalog: e.target.value, cdm_schema: '' }))}>
              <option value="">-- select catalog --</option>
              {catalogs.map(c => <option key={c} value={c}>{c}</option>)}
            </select>
          </div>
          <div className="form-group">
            <label>CDM Schema</label>
            <select value={form.cdm_schema} onChange={e => setForm(f => ({ ...f, cdm_schema: e.target.value }))}>
              <option value="">-- select schema --</option>
              {cdmSchemas.map(s => <option key={s} value={s}>{s}</option>)}
            </select>
          </div>
        </div>
      </div>

      <div className="card">
        <div className="section-header"><span className="section-title">Cohort Results Target</span></div>
        <div className="form-grid">
          <div className="form-group">
            <label>Target Catalog</label>
            <select value={form.target_catalog} onChange={e => setForm(f => ({ ...f, target_catalog: e.target.value, target_schema: '' }))}>
              <option value="">-- select catalog --</option>
              {catalogs.map(c => <option key={c} value={c}>{c}</option>)}
            </select>
          </div>
          <div className="form-group">
            <label>Target Schema</label>
            <select value={form.target_schema} onChange={e => setForm(f => ({ ...f, target_schema: e.target.value }))}>
              <option value="">-- select schema --</option>
              {targetSchemas.map(s => <option key={s} value={s}>{s}</option>)}
            </select>
          </div>
        </div>
      </div>

      <div style={{ display: 'flex', gap: 12 }}>
        <button className="btn btn-primary" onClick={save} disabled={loading}>
          {loading && <span className="spinner" />}
          Save Configuration
        </button>
        <button className="btn btn-secondary" onClick={initTables} disabled={initLoading || !form.warehouse_id}>
          {initLoading && <span className="spinner" style={{ borderTopColor: '#334155' }} />}
          Initialize Tables
        </button>
      </div>
    </div>
  )
}
