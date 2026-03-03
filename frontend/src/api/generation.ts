import type { GenerationJob } from '../types/api'

export async function startGeneration(cohortIds: number[]): Promise<GenerationJob> {
  const r = await fetch('/api/generate', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ cohort_ids: cohortIds }),
  })
  if (!r.ok) throw new Error(await r.text())
  return r.json()
}

export async function getJobStatus(jobId: string): Promise<GenerationJob> {
  const r = await fetch(`/api/generate/${jobId}`)
  if (!r.ok) throw new Error(await r.text())
  return r.json()
}
