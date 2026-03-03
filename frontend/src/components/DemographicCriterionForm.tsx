import type { DemographicCriteria, NumericRange } from '../types/circe'

interface Props {
  criteria: DemographicCriteria
  onChange: (c: DemographicCriteria) => void
}

function NumericRangeInline({ label, value, onChange }: {
  label: string
  value?: NumericRange
  onChange: (v?: NumericRange) => void
}) {
  const v = value ?? { Value: 0, Op: 'gte' as const }
  return (
    <div style={{ display: 'flex', gap: 6, alignItems: 'center', flexWrap: 'wrap' }}>
      <span style={{ fontSize: 12, color: '#6b7280', minWidth: 80 }}>{label}</span>
      <select
        value={v.Op}
        onChange={e => onChange({ ...v, Op: e.target.value as NumericRange['Op'] })}
        style={{ fontSize: 12, border: '1px solid #d0d5dd', borderRadius: 4, padding: '3px 6px' }}
      >
        <option value="gte">≥</option>
        <option value="lte">≤</option>
        <option value="eq">=</option>
        <option value="bt">between</option>
      </select>
      <input
        type="number" min="0" max="150"
        value={v.Value}
        onChange={e => onChange({ ...v, Value: Number(e.target.value) })}
        style={{ width: 60, fontSize: 12, border: '1px solid #d0d5dd', borderRadius: 4, padding: '3px 6px' }}
      />
      {v.Op === 'bt' && (
        <>
          <span style={{ fontSize: 12 }}>and</span>
          <input
            type="number" min="0" max="150"
            value={v.Extent ?? 0}
            onChange={e => onChange({ ...v, Extent: Number(e.target.value) })}
            style={{ width: 60, fontSize: 12, border: '1px solid #d0d5dd', borderRadius: 4, padding: '3px 6px' }}
          />
        </>
      )}
      {value && (
        <button
          style={{ fontSize: 11, background: 'none', border: 'none', cursor: 'pointer', color: '#9ca3af' }}
          onClick={() => onChange(undefined)}
        >✕</button>
      )}
    </div>
  )
}

export default function DemographicCriterionForm({ criteria, onChange }: Props) {
  function toggleGender(conceptId: number) {
    const current = criteria.Gender || []
    const next = current.includes(conceptId)
      ? current.filter(g => g !== conceptId)
      : [...current, conceptId]
    onChange({ ...criteria, Gender: next.length > 0 ? next : undefined })
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
      <div style={{ fontSize: 13, fontWeight: 500, color: '#444', marginBottom: 4 }}>
        Demographic Criteria
      </div>

      <NumericRangeInline
        label="Age (years)"
        value={criteria.Age}
        onChange={v => onChange({ ...criteria, Age: v })}
      />

      <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
        <span style={{ fontSize: 12, color: '#6b7280' }}>Gender:</span>
        <label style={{ display: 'flex', alignItems: 'center', gap: 4, fontSize: 12, cursor: 'pointer' }}>
          <input
            type="checkbox"
            checked={criteria.Gender?.includes(8507) ?? false}
            onChange={() => toggleGender(8507)}
          />
          Male
        </label>
        <label style={{ display: 'flex', alignItems: 'center', gap: 4, fontSize: 12, cursor: 'pointer' }}>
          <input
            type="checkbox"
            checked={criteria.Gender?.includes(8532) ?? false}
            onChange={() => toggleGender(8532)}
          />
          Female
        </label>
      </div>
    </div>
  )
}
