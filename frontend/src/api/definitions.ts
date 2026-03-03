import type { CohortDefSummary, CohortDefDetail } from '../types/api'

export async function listDefinitions(): Promise<CohortDefSummary[]> {
  const r = await fetch('/api/definitions')
  if (!r.ok) throw new Error(await r.text())
  const d = await r.json()
  return Array.isArray(d) ? d : []
}

export async function createDefinition(name: string, description = ''): Promise<{ cohort_id: number; name: string }> {
  const r = await fetch('/api/definitions', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name, description }),
  })
  if (!r.ok) throw new Error(await r.text())
  return r.json()
}

export async function getDefinition(id: number): Promise<CohortDefDetail> {
  const r = await fetch(`/api/definitions/${id}`)
  if (!r.ok) throw new Error(await r.text())
  return r.json()
}

export async function updateDefinition(
  id: number,
  updates: { name?: string; description?: string; circe_expression?: string },
): Promise<void> {
  const r = await fetch(`/api/definitions/${id}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(updates),
  })
  if (!r.ok) throw new Error(await r.text())
}

export async function deleteDefinition(id: number): Promise<void> {
  const r = await fetch(`/api/definitions/${id}`, { method: 'DELETE' })
  if (!r.ok) throw new Error(await r.text())
}
