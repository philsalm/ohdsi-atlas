import type { InclusionRule, ConceptSet, Criterion, DemographicCriteria, DomainName } from '../types/circe'
import { criterionForDomain, getDomainName, DOMAIN_LABELS, emptyInclusionRule } from '../types/circe'
import DomainCriterionForm from './DomainCriterionForm'
import DemographicCriterionForm from './DemographicCriterionForm'

interface Props {
  rule: InclusionRule
  conceptSets: ConceptSet[]
  onChange: (rule: InclusionRule) => void
  onRemove: () => void
}

const DOMAINS: DomainName[] = [
  'ConditionOccurrence', 'DrugExposure', 'Measurement',
  'Observation', 'VisitOccurrence', 'Death', 'ProcedureOccurrence',
]

export default function InclusionRuleEditor({ rule, conceptSets, onChange, onRemove }: Props) {
  function addCriteria(domain: DomainName) {
    onChange({
      ...rule,
      expression: {
        ...rule.expression,
        CriteriaList: [...rule.expression.CriteriaList, criterionForDomain(domain)],
      },
    })
  }

  function addDemographic() {
    onChange({
      ...rule,
      expression: {
        ...rule.expression,
        DemographicCriteriaList: [...rule.expression.DemographicCriteriaList, {}],
      },
    })
  }

  function updateCriterion(idx: number, c: Criterion) {
    onChange({
      ...rule,
      expression: {
        ...rule.expression,
        CriteriaList: rule.expression.CriteriaList.map((cr, i) => i === idx ? c : cr),
      },
    })
  }

  function removeCriterion(idx: number) {
    onChange({
      ...rule,
      expression: {
        ...rule.expression,
        CriteriaList: rule.expression.CriteriaList.filter((_, i) => i !== idx),
      },
    })
  }

  function updateDemo(idx: number, d: DemographicCriteria) {
    onChange({
      ...rule,
      expression: {
        ...rule.expression,
        DemographicCriteriaList: rule.expression.DemographicCriteriaList.map((dm, i) => i === idx ? d : dm),
      },
    })
  }

  function removeDemo(idx: number) {
    onChange({
      ...rule,
      expression: {
        ...rule.expression,
        DemographicCriteriaList: rule.expression.DemographicCriteriaList.filter((_, i) => i !== idx),
      },
    })
  }

  return (
    <div className="inclusion-rule-card">
      <div className="inclusion-rule-header">
        <div className="form-group" style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <input
            type="text"
            placeholder="Rule name…"
            value={rule.name}
            onChange={e => onChange({ ...rule, name: e.target.value })}
            style={{ flex: 1, border: '1px solid #93c5fd', borderRadius: 6, padding: '6px 10px', fontSize: 13, fontWeight: 500 }}
          />
        </div>
        <select
          value={rule.expression.Type}
          onChange={e => onChange({
            ...rule,
            expression: { ...rule.expression, Type: e.target.value as 'ALL' | 'ANY' },
          })}
          style={{ fontSize: 12, border: '1px solid #93c5fd', borderRadius: 6, padding: '6px 8px', background: 'white' }}
        >
          <option value="ALL">ALL of the following</option>
          <option value="ANY">ANY of the following</option>
        </select>
        <button className="btn btn-danger btn-sm" onClick={onRemove}>Remove Rule</button>
      </div>

      {rule.expression.CriteriaList.map((c, idx) => (
        <div key={idx} className="criterion-card" style={{ background: 'white', marginLeft: 12 }}>
          <button className="criterion-remove" onClick={() => removeCriterion(idx)}>×</button>
          <DomainCriterionForm
            criterion={c}
            conceptSets={conceptSets}
            onChange={updated => updateCriterion(idx, updated)}
          />
        </div>
      ))}

      {rule.expression.DemographicCriteriaList.map((d, idx) => (
        <div key={idx} className="criterion-card" style={{ background: 'white', marginLeft: 12 }}>
          <button className="criterion-remove" onClick={() => removeDemo(idx)}>×</button>
          <DemographicCriterionForm
            criteria={d}
            onChange={updated => updateDemo(idx, updated)}
          />
        </div>
      ))}

      <div style={{ marginTop: 10, display: 'flex', gap: 6, flexWrap: 'wrap' }}>
        <span style={{ fontSize: 12, color: '#4b5563', alignSelf: 'center' }}>Add:</span>
        {DOMAINS.map(d => (
          <button key={d} className="btn btn-secondary btn-sm" onClick={() => addCriteria(d)}>
            + {DOMAIN_LABELS[d]}
          </button>
        ))}
        <button className="btn btn-secondary btn-sm" onClick={addDemographic}>
          + Demographic
        </button>
      </div>
    </div>
  )
}
