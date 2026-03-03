// TypeScript mirror of CIRCE Pydantic models

export type Op = 'lt' | 'lte' | 'eq' | 'gte' | 'gt' | 'bt'

export interface NumericRange {
  Value: number
  Extent?: number
  Op: Op
}

export interface DateRange {
  Value: string  // ISO date
  Extent?: string
  Op: Op
}

export interface ConceptSetItem {
  concept_id: number
  concept_name: string
  domain_id: string
  vocabulary_id: string
  isExcluded: boolean
  includeDescendants: boolean
  includeMapped: boolean
}

export interface ConceptSetExpression {
  items: ConceptSetItem[]
}

export interface ConceptSet {
  id: number
  name: string
  expression: ConceptSetExpression
}

export interface ConditionOccurrence {
  CodesetId?: number
  OccurrenceStartDate?: DateRange
  OccurrenceEndDate?: DateRange
  OccurrenceCount?: NumericRange
  First?: boolean
}

export interface DrugExposure {
  CodesetId?: number
  OccurrenceStartDate?: DateRange
  OccurrenceEndDate?: DateRange
  OccurrenceCount?: NumericRange
  First?: boolean
  Quantity?: NumericRange
  DaysSupply?: NumericRange
}

export interface Measurement {
  CodesetId?: number
  OccurrenceStartDate?: DateRange
  OccurrenceCount?: NumericRange
  First?: boolean
  ValueAsNumber?: NumericRange
}

export interface Observation {
  CodesetId?: number
  OccurrenceStartDate?: DateRange
  OccurrenceCount?: NumericRange
  First?: boolean
  ValueAsNumber?: NumericRange
}

export interface VisitOccurrence {
  CodesetId?: number
  OccurrenceStartDate?: DateRange
  OccurrenceEndDate?: DateRange
  OccurrenceCount?: NumericRange
  First?: boolean
}

export interface Death {
  CodesetId?: number
  OccurrenceStartDate?: DateRange
  First?: boolean
}

export interface ProcedureOccurrence {
  CodesetId?: number
  OccurrenceStartDate?: DateRange
  OccurrenceCount?: NumericRange
  First?: boolean
}

export type DomainName =
  | 'ConditionOccurrence'
  | 'DrugExposure'
  | 'Measurement'
  | 'Observation'
  | 'VisitOccurrence'
  | 'Death'
  | 'ProcedureOccurrence'

export interface Criterion {
  ConditionOccurrence?: ConditionOccurrence
  DrugExposure?: DrugExposure
  Measurement?: Measurement
  Observation?: Observation
  VisitOccurrence?: VisitOccurrence
  Death?: Death
  ProcedureOccurrence?: ProcedureOccurrence
}

export interface DemographicCriteria {
  Age?: NumericRange
  Gender?: number[]  // 8507=Male, 8532=Female
}

export interface CriteriaGroup {
  Type: 'ALL' | 'ANY' | 'AT_LEAST' | 'AT_MOST'
  Count?: number
  CriteriaList: Criterion[]
  DemographicCriteriaList: DemographicCriteria[]
  Groups: CriteriaGroup[]
}

export interface InclusionRule {
  name: string
  description: string
  expression: CriteriaGroup
}

export interface ObservationWindow {
  PriorDays: number
  PostDays: number
}

export interface PrimaryCriteria {
  CriteriaList: Criterion[]
  ObservationWindow: ObservationWindow
  PrimaryCriteriaLimit: 'First' | 'Last' | 'All'
}

export interface DateOffsetStrategy {
  DateField: 'StartDate' | 'EndDate'
  Offset: number
}

export interface EndStrategy {
  DateOffset?: DateOffsetStrategy
}

export interface CollapseSettings {
  CollapseType: 'ERA' | 'NONE'
  EraPad: number
}

export interface ExpressionLimit {
  Type: 'First' | 'Last' | 'All'
}

export interface CirceExpression {
  ConceptSets: ConceptSet[]
  PrimaryCriteria: PrimaryCriteria
  InclusionRules: InclusionRule[]
  EndStrategy?: EndStrategy
  CollapseSettings: CollapseSettings
  ExpressionLimit: ExpressionLimit
  CensoringCriteria: Criterion[]
}

// Factory helpers
export function emptyExpression(): CirceExpression {
  return {
    ConceptSets: [],
    PrimaryCriteria: {
      CriteriaList: [],
      ObservationWindow: { PriorDays: 0, PostDays: 0 },
      PrimaryCriteriaLimit: 'First',
    },
    InclusionRules: [],
    EndStrategy: undefined,
    CollapseSettings: { CollapseType: 'ERA', EraPad: 0 },
    ExpressionLimit: { Type: 'All' },
    CensoringCriteria: [],
  }
}

export function emptyCriteriaGroup(): CriteriaGroup {
  return {
    Type: 'ALL',
    CriteriaList: [],
    DemographicCriteriaList: [],
    Groups: [],
  }
}

export function emptyInclusionRule(): InclusionRule {
  return {
    name: 'New Rule',
    description: '',
    expression: emptyCriteriaGroup(),
  }
}

export function criterionForDomain(domain: DomainName): Criterion {
  return { [domain]: {} } as Criterion
}

export function getDomainName(c: Criterion): DomainName | undefined {
  const domains: DomainName[] = [
    'ConditionOccurrence', 'DrugExposure', 'Measurement',
    'Observation', 'VisitOccurrence', 'Death', 'ProcedureOccurrence',
  ]
  return domains.find(d => c[d] !== undefined)
}

export const DOMAIN_LABELS: Record<DomainName, string> = {
  ConditionOccurrence: 'Condition',
  DrugExposure: 'Drug Exposure',
  Measurement: 'Measurement',
  Observation: 'Observation',
  VisitOccurrence: 'Visit',
  Death: 'Death',
  ProcedureOccurrence: 'Procedure',
}
