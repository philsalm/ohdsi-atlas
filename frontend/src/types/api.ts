// API response types

export interface Warehouse {
  id: string
  name: string
  http_path: string
  state: string | null
}

export interface ConfigResponse {
  cdm_catalog: string
  cdm_schema: string
  target_catalog: string
  target_schema: string
  warehouse_id: string
  http_path: string
  is_configured: boolean
}

export interface Concept {
  concept_id: number
  concept_name: string
  domain_id: string
  vocabulary_id: string
  standard_concept: string | null
  concept_code: string
}

export interface ConceptDetail extends Concept {
  valid_start_date?: string
  valid_end_date?: string
}

export interface ConceptAncestorRow {
  descendant_concept_id: number
  concept_name: string
  domain_id: string
  vocabulary_id: string
  min_levels_of_separation: number
  max_levels_of_separation: number
}

export interface ConceptRelatedRow {
  concept_id_2: number
  concept_name: string
  domain_id: string
  vocabulary_id: string
  relationship_id: string
}

export interface ConceptSetSummary {
  concept_set_id: number
  name: string
  created_at: string
  updated_at: string
}

export interface ConceptSetItemAPI {
  concept_id: number
  concept_name: string
  domain_id: string
  vocabulary_id: string
  is_excluded: boolean
  include_descendants: boolean
  include_mapped: boolean
}

export interface ConceptSetDetail extends ConceptSetSummary {
  items: ConceptSetItemAPI[]
}

export interface CohortDefSummary {
  cohort_id: number
  name: string
  description: string
  created_at: string
  updated_at: string
}

export interface CohortDefDetail extends CohortDefSummary {
  circe_expression: Record<string, unknown>
}

export interface GenerationJob {
  job_id: string
  status: 'running' | 'completed' | 'failed'
  total: number
  completed: number
  current_cohort: string | null
  errors: string[]
}

export interface CohortCount {
  cohort_definition_id: number
  cohort_name: string
  subject_count: number
  entry_count: number
}

export interface AttritionRow {
  rule_sequence: number
  name: string
  person_count: number
  gain_count: number
  person_total: number
}

export interface SummaryStats {
  cohort_definition_id: number
  cohort_name: string
  base_count: number
  final_count: number
}
