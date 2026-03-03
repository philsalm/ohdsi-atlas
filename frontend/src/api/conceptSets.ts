import type { ConceptSetSummary, ConceptSetDetail, ConceptSetItemAPI } from '../types/api'

export async function listConceptSets(): Promise<ConceptSetSummary[]> {
  const r = await fetch('/api/concept_sets')
  if (!r.ok) throw new Error(await r.text())
  const d = await r.json()
  return Array.isArray(d) ? d : []
}

export async function createConceptSet(name: string): Promise<{ concept_set_id: number; name: string }> {
  const r = await fetch('/api/concept_sets', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name }),
  })
  if (!r.ok) throw new Error(await r.text())
  return r.json()
}

export async function getConceptSet(id: number): Promise<ConceptSetDetail> {
  const r = await fetch(`/api/concept_sets/${id}`)
  if (!r.ok) throw new Error(await r.text())
  return r.json()
}

export async function deleteConceptSet(id: number): Promise<void> {
  const r = await fetch(`/api/concept_sets/${id}`, { method: 'DELETE' })
  if (!r.ok) throw new Error(await r.text())
}

export async function replaceItems(
  id: number,
  items: ConceptSetItemAPI[],
): Promise<void> {
  const r = await fetch(`/api/concept_sets/${id}/items`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(items),
  })
  if (!r.ok) throw new Error(await r.text())
}
