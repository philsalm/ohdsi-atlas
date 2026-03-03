import { useEffect, useState } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import type { CirceExpression, Criterion, DomainName } from '../types/circe'
import {
  emptyExpression, emptyInclusionRule, criterionForDomain,
  emptyCriteriaGroup, DOMAIN_LABELS,
} from '../types/circe'
import { getDefinition, updateDefinition } from '../api/definitions'
import DomainCriterionForm from '../components/DomainCriterionForm'
import InclusionRuleEditor from '../components/InclusionRuleEditor'
import EndStrategyForm from '../components/EndStrategyForm'

export default function CohortBuilder() {
  const { id } = useParams<{ id: string }>()
  const cohortId = Number(id)
  const navigate = useNavigate()

  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [expr, setExpr] = useState<CirceExpression>(emptyExpression())
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [msg, setMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null)

  useEffect(() => {
    async function load() {
      try {
        const def = await getDefinition(cohortId)
        setName(def.name)
        setDescription(def.description || '')
        const raw = def.circe_expression
        if (raw && typeof raw === 'object' && Object.keys(raw).length > 0) {
          setExpr({
            ...emptyExpression(),
            ...(raw as Partial<CirceExpression>),
          })
        }
      } catch (e: any) {
        setMsg({ type: 'error', text: e.message })
      } finally {
        setLoading(false)
      }
    }
    load()
  }, [cohortId])

  async function save() {
    setSaving(true); setMsg(null)
    try {
      await updateDefinition(cohortId, {
        name,
        description,
        circe_expression: JSON.stringify(expr),
      })
      setMsg({ type: 'success', text: 'Cohort definition saved.' })
    } catch (e: any) {
      setMsg({ type: 'error', text: e.message })
    } finally {
      setSaving(false)
    }
  }

  function addPrimaryCriterion(domain: DomainName) {
    setExpr(e => ({
      ...e,
      PrimaryCriteria: {
        ...e.PrimaryCriteria,
        CriteriaList: [...e.PrimaryCriteria.CriteriaList, criterionForDomain(domain)],
      },
    }))
  }

  function updatePrimaryCriterion(idx: number, criterion: Criterion) {
    setExpr(e => ({
      ...e,
      PrimaryCriteria: {
        ...e.PrimaryCriteria,
        CriteriaList: e.PrimaryCriteria.CriteriaList.map((c, i) => i === idx ? criterion : c),
      },
    }))
  }

  function removePrimaryCriterion(idx: number) {
    setExpr(e => ({
      ...e,
      PrimaryCriteria: {
        ...e.PrimaryCriteria,
        CriteriaList: e.PrimaryCriteria.CriteriaList.filter((_, i) => i !== idx),
      },
    }))
  }

  function addInclusionRule() {
    setExpr(e => ({
      ...e,
      InclusionRules: [...e.InclusionRules, emptyInclusionRule()],
    }))
  }

  if (loading) return <div style={{ padding: 20, color: '#6b7280' }}>Loading…</div>

  const domains: DomainName[] = [
    'ConditionOccurrence', 'DrugExposure', 'Measurement',
    'Observation', 'VisitOccurrence', 'Death', 'ProcedureOccurrence',
  ]

  return (
    <div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 20 }}>
        <button className="btn btn-secondary btn-sm" onClick={() => navigate('/cohorts')}>← Back</button>
        <h1 className="page-title" style={{ margin: 0 }}>Cohort Builder</h1>
      </div>

      {msg && <div className={`alert alert-${msg.type}`}>{msg.text}</div>}

      {/* Cohort metadata */}
      <div className="card">
        <div className="section-title" style={{ marginBottom: 12 }}>Cohort Info</div>
        <div className="form-grid">
          <div className="form-group">
            <label>Name</label>
            <input value={name} onChange={e => setName(e.target.value)} placeholder="Cohort name…" />
          </div>
          <div className="form-group">
            <label>Description</label>
            <input value={description} onChange={e => setDescription(e.target.value)} placeholder="Optional description…" />
          </div>
        </div>
      </div>

      {/* ─── Primary Criteria (Cohort Entry Events) ─── */}
      <div className="card">
        <div className="section-header">
          <span className="section-title">Cohort Entry Events</span>
          <div className="actions">
            <span style={{ fontSize: 12, color: '#6b7280', marginRight: 4 }}>Add criteria:</span>
            {domains.map(d => (
              <button key={d} className="btn btn-secondary btn-sm" onClick={() => addPrimaryCriterion(d)}>
                + {DOMAIN_LABELS[d]}
              </button>
            ))}
          </div>
        </div>

        <div style={{ marginBottom: 12 }}>
          <label style={{ fontSize: 13, fontWeight: 500, marginRight: 8 }}>Entry Limit:</label>
          <select
            value={expr.PrimaryCriteria.PrimaryCriteriaLimit}
            onChange={e => setExpr(ex => ({
              ...ex,
              PrimaryCriteria: { ...ex.PrimaryCriteria, PrimaryCriteriaLimit: e.target.value as 'First' | 'Last' | 'All' },
            }))}
            style={{ fontSize: 13, border: '1px solid #d0d5dd', borderRadius: 6, padding: '4px 8px' }}
          >
            <option value="First">First event per person</option>
            <option value="Last">Last event per person</option>
            <option value="All">All events</option>
          </select>
        </div>

        {expr.PrimaryCriteria.CriteriaList.length === 0 && (
          <p style={{ color: '#6b7280', fontSize: 13 }}>
            No entry criteria yet. Add a criterion using the buttons above.
          </p>
        )}

        {expr.PrimaryCriteria.CriteriaList.map((criterion, idx) => (
          <div key={idx} className="criterion-card">
            <button className="criterion-remove" onClick={() => removePrimaryCriterion(idx)}>×</button>
            <DomainCriterionForm
              criterion={criterion}
              conceptSets={expr.ConceptSets}
              onChange={c => updatePrimaryCriterion(idx, c)}
            />
          </div>
        ))}

        {/* Observation window */}
        <div style={{ marginTop: 12, paddingTop: 12, borderTop: '1px solid #f1f5f9' }}>
          <div style={{ fontSize: 13, fontWeight: 500, marginBottom: 8, color: '#444' }}>
            Observation Window (days before/after entry)
          </div>
          <div style={{ display: 'flex', gap: 16, alignItems: 'center' }}>
            <div className="form-group" style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <label style={{ whiteSpace: 'nowrap' }}>Prior days:</label>
              <input
                type="number" min="0"
                value={expr.PrimaryCriteria.ObservationWindow.PriorDays}
                onChange={e => setExpr(ex => ({
                  ...ex,
                  PrimaryCriteria: {
                    ...ex.PrimaryCriteria,
                    ObservationWindow: { ...ex.PrimaryCriteria.ObservationWindow, PriorDays: Number(e.target.value) },
                  },
                }))}
                style={{ width: 80, border: '1px solid #d0d5dd', borderRadius: 6, padding: '6px 8px', fontSize: 13 }}
              />
            </div>
            <div className="form-group" style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <label style={{ whiteSpace: 'nowrap' }}>Post days:</label>
              <input
                type="number" min="0"
                value={expr.PrimaryCriteria.ObservationWindow.PostDays}
                onChange={e => setExpr(ex => ({
                  ...ex,
                  PrimaryCriteria: {
                    ...ex.PrimaryCriteria,
                    ObservationWindow: { ...ex.PrimaryCriteria.ObservationWindow, PostDays: Number(e.target.value) },
                  },
                }))}
                style={{ width: 80, border: '1px solid #d0d5dd', borderRadius: 6, padding: '6px 8px', fontSize: 13 }}
              />
            </div>
          </div>
        </div>
      </div>

      {/* ─── Inclusion Rules ─── */}
      <div className="card">
        <div className="section-header">
          <span className="section-title">Inclusion Rules ({expr.InclusionRules.length})</span>
          <button className="btn btn-primary btn-sm" onClick={addInclusionRule}>+ Add Inclusion Rule</button>
        </div>

        {expr.InclusionRules.length === 0 && (
          <p style={{ color: '#6b7280', fontSize: 13 }}>
            No inclusion rules. All qualifying events will be included.
          </p>
        )}

        {expr.InclusionRules.map((rule, idx) => (
          <InclusionRuleEditor
            key={idx}
            rule={rule}
            conceptSets={expr.ConceptSets}
            onChange={updated => setExpr(e => ({
              ...e,
              InclusionRules: e.InclusionRules.map((r, i) => i === idx ? updated : r),
            }))}
            onRemove={() => setExpr(e => ({
              ...e,
              InclusionRules: e.InclusionRules.filter((_, i) => i !== idx),
            }))}
          />
        ))}
      </div>

      {/* ─── Cohort Exit ─── */}
      <div className="card">
        <div className="section-title" style={{ marginBottom: 12 }}>Cohort Exit</div>
        <EndStrategyForm
          endStrategy={expr.EndStrategy}
          collapseSettings={expr.CollapseSettings}
          onChange={(es, cs) => setExpr(e => ({ ...e, EndStrategy: es, CollapseSettings: cs }))}
        />
      </div>

      <div style={{ display: 'flex', gap: 12 }}>
        <button className="btn btn-primary" onClick={save} disabled={saving}>
          {saving && <span className="spinner" />}
          Save Cohort Definition
        </button>
        <button className="btn btn-secondary" onClick={() => navigate('/generate')}>
          Go to Generate →
        </button>
      </div>
    </div>
  )
}
