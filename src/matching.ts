export const SCORING_POINTS = [10, 15, 30, 60, 85, 100] as const
export type ScoringPoints = (typeof SCORING_POINTS)[number]

export interface CuratedAnswer {
  readonly canonical: string
  readonly tier: ScoringPoints
  readonly aliases: readonly string[]
}

export interface CuratedPrompt {
  readonly text: string
  readonly answers: readonly CuratedAnswer[]
}

export type GradeResult = Readonly<{
  points: 0 | ScoringPoints
  matchedCanonical: string | null
}>

const MIN_COMPACT_LENGTH = 4
const MIN_TYPO_LENGTH = 4

export function normalizeAnswer(raw: string): string {
  return raw
    .trim()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/^\/+/, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
    .replace(/\s+/g, ' ')
}

export function compactAnswer(normalized: string): string {
  return normalized.replace(/\s+/g, '')
}

function oneTypo(input: string, candidate: string): boolean {
  if (Math.min(input.length, candidate.length) < MIN_TYPO_LENGTH || Math.abs(input.length - candidate.length) > 1) {
    return false
  }
  const [short, long] = input.length <= candidate.length ? [input, candidate] : [candidate, input]
  let i = 0
  while (i < short.length && short[i] === long[i]) i++
  if (long.length !== short.length) {
    return /[a-z]/.test(long[i]) && short.slice(i) === long.slice(i + 1)
  }
  if (i === short.length || !/^[a-z]$/.test(short[i]) || !/^[a-z]$/.test(long[i])) return false
  if (short.slice(i + 1) === long.slice(i + 1)) return true
  return short[i] === long[i + 1] && short[i + 1] === long[i] && short.slice(i + 2) === long.slice(i + 2)
}

const miss: GradeResult = { points: 0, matchedCanonical: null }

export function gradeAnswer(prompt: CuratedPrompt, rawAnswer: string): GradeResult {
  const input = normalizeAnswer(rawAnswer)
  if (!input) return miss
  const compact = compactAnswer(input)
  let correction: CuratedAnswer | undefined
  let ambiguous = false
  for (const entry of prompt.answers) {
    for (const term of [entry.canonical, ...entry.aliases]) {
      const normalized = normalizeAnswer(term)
      const candidate = compactAnswer(normalized)
      if (input === normalized || (compact.length >= MIN_COMPACT_LENGTH && compact === candidate)) {
        return { points: entry.tier, matchedCanonical: entry.canonical }
      }
      // A later exact name always outranks a typo, even after a tie.
      if (ambiguous || correction === entry) continue
      if (oneTypo(compact, candidate)) {
        ambiguous = correction !== undefined
        correction = entry
      }
    }
  }
  if (ambiguous || !correction) return miss
  return { points: correction.tier, matchedCanonical: correction.canonical }
}
