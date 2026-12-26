export const tiers = [
  { name: 'Miss', points: 0, ms: 430, color: '#d7cfec' },
  { name: 'Normie Fish', points: 10, ms: 640, color: '#b3e7ff' },
  { name: 'Golden Fish', points: 15, ms: 810, color: '#ffca79' },
  { name: 'Walking Normie Fish', points: 30, ms: 1150, color: '#7ef6d4' },
  { name: 'Rare', points: 60, ms: 1770, color: '#8ddfff' },
  { name: 'Deep Cut', points: 85, ms: 2450, color: '#e2a3ff' },
  { name: 'One in Lumenion', points: 100, ms: 3600, color: '#ffdc29' },
] as const

export type Tier = (typeof tiers)[number]
export const PROMPTS = 7
export const MAX_ANSWER_CHARS = 120
export const PROMPT_SECONDS = 25
export const WARN_SECONDS = 5
export const MAX_GAIN = 100
export const MAX_TT = MAX_GAIN * PROMPTS
const realms = ['', 'Sky', 'Void', 'Eternal', 'Galaxy'] as const
const step = MAX_TT / (realms.length - 1)

export const realm = (tt: number) => realms[Math.floor(tt / step)]
export const total = (outcomes: readonly Tier[]) => outcomes.reduce((sum, t) => sum + t.points, 0)
export const metres = (tt: number) => `${(tt * 10).toLocaleString('en-US')} m`

export const boostChain = (outcomes: readonly Tier[]) =>
  outcomes.reduce((count, tier) => (tier.points >= 60 ? count + 1 : 0), 0)

export function tierByPoints(points: number): Tier {
  return tiers.find((tier) => tier.points === points) ?? tiers[0]
}

export type Round = Readonly<{
  phase: 'home' | 'ready' | 'flight' | 'results' | 'rewind'
  roundNumber: number
  outcomes: readonly Tier[]
  answers: readonly string[]
  matched: readonly (string | null)[]
  run: number
  pendingRound?: number
}>

export type Action =
  | { type: 'start'; run: number; roundNumber?: number }
  | { type: 'switch'; run: number; roundNumber: number; rewind: boolean }
  | { type: 'home' }
  | { type: 'returned'; run: number }
  | {
      type: 'hydrate'
      roundNumber: number
      phase: 'ready' | 'results'
      outcomes: readonly Tier[]
      answers: readonly string[]
      matched: readonly (string | null)[]
    }
  | {
      type: 'select'
      tier: Tier
      instant: boolean
      run: number
      slot: number
      answer?: string
      matchedCanonical?: string | null
    }
  | { type: 'settle'; run: number; slot: number }

export const initialRound: Round = {
  phase: 'home',
  roundNumber: 1,
  run: 0,
  outcomes: [],
  answers: [],
  matched: [],
}

function settled(outcomes: readonly Tier[]): Round['phase'] {
  return outcomes.length === PROMPTS ? 'results' : 'ready'
}

export function reduceRound(state: Round, action: Action): Round {
  switch (action.type) {
    case 'home':
      return { ...initialRound, run: state.run + 1 }
    case 'hydrate':
      if (action.outcomes.length !== action.answers.length || action.answers.length !== action.matched.length ||
        action.outcomes.length > PROMPTS || action.phase !== settled(action.outcomes)) return state
      return {
        phase: action.phase,
        roundNumber: action.roundNumber,
        outcomes: [...action.outcomes],
        answers: [...action.answers],
        matched: [...action.matched],
        run: state.run + 1,
      }
    case 'switch':
      if (action.run !== state.run || (state.phase !== 'home' && state.phase !== 'results')) return state
      if (action.rewind && state.phase === 'results') {
        return { ...state, phase: 'rewind', pendingRound: action.roundNumber }
      }
      return {
        phase: 'ready',
        roundNumber: action.roundNumber,
        outcomes: [],
        answers: [],
        matched: [],
        run: state.run + 1,
      }
    case 'returned':
      if (state.phase !== 'rewind' || action.run !== state.run) return state
      return {
        phase: 'ready',
        roundNumber: state.pendingRound ?? state.roundNumber,
        outcomes: [],
        answers: [],
        matched: [],
        run: state.run + 1,
      }
    case 'start':
      if (action.run !== state.run || state.phase !== 'home') return state
      return {
        phase: 'ready',
        roundNumber: action.roundNumber ?? state.roundNumber,
        outcomes: [],
        answers: [],
        matched: [],
        run: state.run + 1,
      }
    case 'select': {
      if (state.phase !== 'ready' || action.run !== state.run || action.slot !== state.outcomes.length) {
        return state
      }
      const outcomes = [...state.outcomes, action.tier]
      const answers = [...state.answers, (action.answer ?? '').trim()]
      const matched = [...state.matched, action.matchedCanonical ?? null]
      return { ...state, outcomes, answers, matched, phase: action.instant ? settled(outcomes) : 'flight' }
    }
    case 'settle':
      if (state.phase !== 'flight' || action.run !== state.run || action.slot !== state.outcomes.length) {
        return state
      }
      return { ...state, phase: settled(state.outcomes) }
  }
}
