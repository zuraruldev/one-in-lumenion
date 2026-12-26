import { PROMPTS, tiers } from './game.ts'

export type Counts = Readonly<Record<number, number>>
export type Board = Readonly<{ counts: Counts; own: number | null }>

// Enumerate possible totals, weighting each tier equally. Never add these to live scores.
function combinations(rounds: number): Counts {
  if (rounds === 0) return { 0: 1 }
  const previous = combinations(rounds - 1)
  const next: Record<number, number> = {}
  for (const [score, count] of Object.entries(previous)) {
    for (const { points } of tiers) {
      const tt = Number(score) + points
      next[tt] = (next[tt] ?? 0) + count
    }
  }
  return next
}

export const previewCounts = combinations(PROMPTS)
export const possibleScore = (score: unknown): score is number =>
  typeof score === 'number' && Object.hasOwn(previewCounts, score)

export function validBoard(value: unknown): value is Board {
  if (!value || typeof value !== 'object' || !('counts' in value) || !('own' in value)) return false
  const { counts, own } = value
  if (own !== null && !possibleScore(own)) return false
  if (!counts || typeof counts !== 'object' || Array.isArray(counts)) return false
  return Object.entries(counts).every(([score, count]) =>
    Object.hasOwn(previewCounts, score) && Number.isSafeInteger(count) && count > 0 && count <= 10100,
  )
}

export function percentageBelow(tt: number, counts: Counts) {
  const scores = Object.entries(counts)
  const players = scores.reduce((n, [, count]) => n + count, 0)
  const lower = scores.reduce((n, [score, count]) => n + (Number(score) < tt ? count : 0), 0)
  return players ? Math.floor(100 * lower / players) : null
}

// Smooth only the line. The comparison uses exact totals, including ties.
export function density(tt: number, counts: Counts) {
  const bandwidth = 44
  return Object.entries(counts).reduce((sum, [score, count]) => {
    const distance = (tt - Number(score)) / bandwidth
    return sum + count * Math.exp(-0.5 * distance * distance)
  }, 0)
}
