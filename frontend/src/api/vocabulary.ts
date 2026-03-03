import type { Concept, ConceptDetail, ConceptAncestorRow, ConceptRelatedRow } from '../types/api'

export async function searchConcepts(params: {
  q: string
  domain_id?: string
  vocabulary_id?: string
  standard_only?: boolean
  limit?: number
}): Promise<Concept[]> {
  const p = new URLSearchParams({ q: params.q })
  if (params.domain_id) p.set('domain_id', params.domain_id)
  if (params.vocabulary_id) p.set('vocabulary_id', params.vocabulary_id)
  if (params.standard_only !== undefined) p.set('standard_only', String(params.standard_only))
  if (params.limit) p.set('limit', String(params.limit))
  const r = await fetch(`/api/vocabulary/search?${p}`)
  if (!r.ok) throw new Error(await r.text())
  return r.json()
}

export async function getConcept(conceptId: number): Promise<ConceptDetail> {
  const r = await fetch(`/api/vocabulary/concept/${conceptId}`)
  if (!r.ok) throw new Error(await r.text())
  return r.json()
}

export async function getDescendants(conceptId: number): Promise<ConceptAncestorRow[]> {
  const r = await fetch(`/api/vocabulary/descendants/${conceptId}`)
  if (!r.ok) throw new Error(await r.text())
  return r.json()
}

export async function getRelated(conceptId: number): Promise<ConceptRelatedRow[]> {
  const r = await fetch(`/api/vocabulary/related/${conceptId}`)
  if (!r.ok) throw new Error(await r.text())
  return r.json()
}

export async function listDomains(): Promise<string[]> {
  const r = await fetch('/api/vocabulary/domains')
  if (!r.ok) throw new Error(await r.text())
  return r.json()
}
