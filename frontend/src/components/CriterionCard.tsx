import type { Criterion, ConceptSet } from '../types/circe'
import { getDomainName, DOMAIN_LABELS } from '../types/circe'
import DomainCriterionForm from './DomainCriterionForm'

interface Props {
  criterion: Criterion
  conceptSets: ConceptSet[]
  onChange: (c: Criterion) => void
  onRemove: () => void
}

export default function CriterionCard({ criterion, conceptSets, onChange, onRemove }: Props) {
  const domainName = getDomainName(criterion)

  return (
    <div className="criterion-card">
      <button className="criterion-remove" onClick={onRemove}>×</button>
      {domainName && (
        <div className="criterion-card-header">
          <span className={`badge badge-${DOMAIN_LABELS[domainName].split(' ')[0]}`}>
            {DOMAIN_LABELS[domainName]}
          </span>
        </div>
      )}
      <DomainCriterionForm
        criterion={criterion}
        conceptSets={conceptSets}
        onChange={onChange}
      />
    </div>
  )
}
