import type { ConceptSet } from '../types/circe'

interface Props {
  conceptSets: ConceptSet[]
  value: number | undefined
  onChange: (id: number | undefined) => void
  label?: string
}

export default function ConceptSetPicker({ conceptSets, value, onChange, label = 'Concept Set' }: Props) {
  return (
    <div className="form-group">
      <label>{label}</label>
      <select
        value={value ?? ''}
        onChange={e => onChange(e.target.value ? Number(e.target.value) : undefined)}
      >
        <option value="">-- any concept --</option>
        {conceptSets.map(cs => (
          <option key={cs.id} value={cs.id}>{cs.name}</option>
        ))}
      </select>
      {conceptSets.length === 0 && (
        <span style={{ fontSize: 11, color: '#9ca3af' }}>
          No concept sets loaded — add them to the cohort expression first.
        </span>
      )}
    </div>
  )
}
