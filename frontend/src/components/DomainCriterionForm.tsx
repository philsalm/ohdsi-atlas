import type { Criterion, ConceptSet, DomainName, DateRange, NumericRange } from '../types/circe'
import { getDomainName, DOMAIN_LABELS, criterionForDomain } from '../types/circe'
import ConceptSetPicker from './ConceptSetPicker'

interface Props {
  criterion: Criterion
  conceptSets: ConceptSet[]
  onChange: (c: Criterion) => void
}

const DOMAINS: DomainName[] = [
  'ConditionOccurrence', 'DrugExposure', 'Measurement',
  'Observation', 'VisitOccurrence', 'Death', 'ProcedureOccurrence',
]

function DateRangeField({ label, value, onChange }: {
  label: string
  value?: DateRange
  onChange: (v?: DateRange) => void
}) {
  const v = value ?? { Value: '', Op: 'gte' as const }
  return (
    <div style={{ display: 'flex', gap: 6, alignItems: 'center', flexWrap: 'wrap' }}>
      <span style={{ fontSize: 12, color: '#6b7280', minWidth: 100 }}>{label}</span>
      <select
        value={v.Op}
        onChange={e => onChange({ ...v, Op: e.target.value as DateRange['Op'] })}
        style={{ fontSize: 12, border: '1px solid #d0d5dd', borderRadius: 4, padding: '3px 6px' }}
      >
        <option value="gte">on or after</option>
        <option value="lte">on or before</option>
        <option value="eq">on</option>
        <option value="bt">between</option>
      </select>
      <input
        type="date"
        value={v.Value}
        onChange={e => onChange({ ...v, Value: e.target.value })}
        style={{ fontSize: 12, border: '1px solid #d0d5dd', borderRadius: 4, padding: '3px 6px' }}
      />
      {v.Op === 'bt' && (
        <input
          type="date"
          value={v.Extent || ''}
          onChange={e => onChange({ ...v, Extent: e.target.value })}
          style={{ fontSize: 12, border: '1px solid #d0d5dd', borderRadius: 4, padding: '3px 6px' }}
        />
      )}
      {value && (
        <button
          style={{ fontSize: 11, background: 'none', border: 'none', cursor: 'pointer', color: '#9ca3af' }}
          onClick={() => onChange(undefined)}
        >
          ✕ clear
        </button>
      )}
    </div>
  )
}

function NumericRangeField({ label, value, onChange }: {
  label: string
  value?: NumericRange
  onChange: (v?: NumericRange) => void
}) {
  const v = value ?? { Value: 0, Op: 'gte' as const }
  return (
    <div style={{ display: 'flex', gap: 6, alignItems: 'center', flexWrap: 'wrap' }}>
      <span style={{ fontSize: 12, color: '#6b7280', minWidth: 100 }}>{label}</span>
      <select
        value={v.Op}
        onChange={e => onChange({ ...v, Op: e.target.value as NumericRange['Op'] })}
        style={{ fontSize: 12, border: '1px solid #d0d5dd', borderRadius: 4, padding: '3px 6px' }}
      >
        <option value="gte">≥</option>
        <option value="lte">≤</option>
        <option value="eq">=</option>
        <option value="gt">&gt;</option>
        <option value="lt">&lt;</option>
        <option value="bt">between</option>
      </select>
      <input
        type="number" min="0"
        value={v.Value}
        onChange={e => onChange({ ...v, Value: Number(e.target.value) })}
        style={{ width: 70, fontSize: 12, border: '1px solid #d0d5dd', borderRadius: 4, padding: '3px 6px' }}
      />
      {v.Op === 'bt' && (
        <input
          type="number" min="0"
          value={v.Extent ?? 0}
          onChange={e => onChange({ ...v, Extent: Number(e.target.value) })}
          style={{ width: 70, fontSize: 12, border: '1px solid #d0d5dd', borderRadius: 4, padding: '3px 6px' }}
        />
      )}
      {value && (
        <button
          style={{ fontSize: 11, background: 'none', border: 'none', cursor: 'pointer', color: '#9ca3af' }}
          onClick={() => onChange(undefined)}
        >
          ✕ clear
        </button>
      )}
    </div>
  )
}

export default function DomainCriterionForm({ criterion, conceptSets, onChange }: Props) {
  const domainName = getDomainName(criterion)
  const domainObj = domainName ? criterion[domainName] as Record<string, unknown> : {}

  function setDomain(d: DomainName) {
    onChange(criterionForDomain(d))
  }

  function updateField(field: string, val: unknown) {
    if (!domainName) return
    onChange({
      ...criterion,
      [domainName]: { ...(domainObj || {}), [field]: val },
    })
  }

  return (
    <div>
      <div className="criterion-card-header">
        <span style={{ fontSize: 12, color: '#6b7280' }}>Domain:</span>
        <select
          value={domainName || ''}
          onChange={e => setDomain(e.target.value as DomainName)}
          style={{ fontSize: 13, border: '1px solid #d0d5dd', borderRadius: 6, padding: '4px 8px', fontWeight: 500 }}
        >
          <option value="">-- select domain --</option>
          {DOMAINS.map(d => (
            <option key={d} value={d}>{DOMAIN_LABELS[d]}</option>
          ))}
        </select>
        {domainName && (
          <span className={`badge badge-${DOMAIN_LABELS[domainName].split(' ')[0]}`}>
            {DOMAIN_LABELS[domainName]}
          </span>
        )}
      </div>

      {domainName && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <ConceptSetPicker
            conceptSets={conceptSets}
            value={domainObj['CodesetId'] as number | undefined}
            onChange={v => updateField('CodesetId', v)}
            label="Concept Set (code filter)"
          />

          <DateRangeField
            label="Start Date"
            value={domainObj['OccurrenceStartDate'] as DateRange | undefined}
            onChange={v => updateField('OccurrenceStartDate', v)}
          />

          {domainName !== 'Death' && domainName !== 'Measurement' && (
            <DateRangeField
              label="End Date"
              value={domainObj['OccurrenceEndDate'] as DateRange | undefined}
              onChange={v => updateField('OccurrenceEndDate', v)}
            />
          )}

          {domainName !== 'Death' && (
            <NumericRangeField
              label="Occurrence Count"
              value={domainObj['OccurrenceCount'] as NumericRange | undefined}
              onChange={v => updateField('OccurrenceCount', v)}
            />
          )}

          <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12, cursor: 'pointer' }}>
            <input
              type="checkbox"
              checked={Boolean(domainObj['First'])}
              onChange={e => updateField('First', e.target.checked)}
            />
            First occurrence only
          </label>
        </div>
      )}
    </div>
  )
}
