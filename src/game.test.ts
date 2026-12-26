import { describe, expect, it } from 'vitest'
import {
  initialRound,
  boostChain,
  metres,
  PROMPT_SECONDS,
  realm,
  reduceRound,
  tierByPoints,
  tiers,
  total,
  WARN_SECONDS,
  type Round,
} from './game'

const newRound = (roundNumber = 3) =>
  reduceRound(initialRound, { type: 'start', run: 0, roundNumber })
const instant = (state: Round, index: number) =>
  reduceRound(state, {
    type: 'select',
    tier: tiers[index],
    instant: true,
    run: state.run,
    slot: state.outcomes.length,
  })

describe('time travel', () => {
  it('uses the approved tiers, durations and score conversions', () => {
    expect(tiers.map((t) => t.name)).toEqual([
      'Miss',
      'Normie Fish',
      'Golden Fish',
      'Walking Normie Fish',
      'Rare',
      'Deep Cut',
      'One in Lumenion',
    ])
    expect(tiers.map((t) => t.points)).toEqual([0, 10, 15, 30, 60, 85, 100])
    expect(tiers.map((t) => t.ms)).toEqual([430, 640, 810, 1150, 1770, 2450, 3600])
    expect(metres(700)).toBe('7,000 m')
    expect(PROMPT_SECONDS).toBe(25)
    expect(WARN_SECONDS).toBe(5)
  })

  it('maps tier points cleanly and falls back to Miss for unknown values', () => {
    expect(tierByPoints(0).name).toBe('Miss')
    expect(tierByPoints(10).name).toBe('Normie Fish')
    expect(tierByPoints(15).name).toBe('Golden Fish')
    expect(tierByPoints(30).name).toBe('Walking Normie Fish')
    expect(tierByPoints(60).name).toBe('Rare')
    expect(tierByPoints(85).name).toBe('Deep Cut')
    expect(tierByPoints(100).name).toBe('One in Lumenion')
    expect(tierByPoints(999).name).toBe('Miss')
  })

  it('does not reveal a realm until its threshold', () => {
    expect([0, 174, 175, 349, 350, 524, 525, 699, 700].map(realm)).toEqual([
      '',
      '',
      'Sky',
      'Sky',
      'Void',
      'Void',
      'Eternal',
      'Eternal',
      'Galaxy',
    ])
  })

  it.each([
    { sequence: [0, 0, 0, 0, 0, 0, 0], tt: 0 },
    { sequence: [0, 1, 2, 3, 4, 5, 6], tt: 300 },
    { sequence: [6, 6, 6, 6, 6, 6, 5], tt: 685 },
    { sequence: [6, 6, 6, 6, 6, 6, 6], tt: 700 },
  ])('stops at $tt TT after seven outcomes', ({ sequence, tt }) => {
    const done = sequence.reduce(instant, newRound())
    expect(done.phase).toBe('results')
    expect(total(done.outcomes)).toBe(tt)
    expect(done.outcomes).toHaveLength(7)
    expect(instant(done, 6)).toBe(done)
  })

  it('rejects duplicate selections and settlements from another round or slot', () => {
    expect(instant(initialRound, 6)).toBe(initialRound)
    const ready = newRound()
    const staleSelect = { type: 'select', tier: tiers[6], instant: true, run: ready.run, slot: 0 } as const
    const afterInstant = reduceRound(ready, staleSelect)
    expect(afterInstant.outcomes).toHaveLength(1)
    expect(reduceRound(afterInstant, staleSelect)).toBe(afterInstant)
    expect(reduceRound(ready, { ...staleSelect, run: 99 })).toBe(ready)
    const flight = reduceRound(ready, {
      type: 'select',
      tier: tiers[6],
      instant: false,
      run: ready.run,
      slot: 0,
    })
    expect(ready.outcomes).toEqual([])
    expect(flight.phase).toBe('flight')
    expect(instant(flight, 5)).toBe(flight)
    expect(reduceRound(flight, { type: 'start', run: flight.run })).toBe(flight)
    const finish = { type: 'settle', run: flight.run, slot: 1 } as const
    expect(reduceRound(flight, { ...finish, run: 0 })).toBe(flight)
    expect(reduceRound(flight, { ...finish, slot: 2 })).toBe(flight)
    const next = reduceRound(flight, finish)
    expect(next.phase).toBe('ready')
    expect(reduceRound(next, finish)).toBe(next)
    expect(total(next.outcomes)).toBe(100)
  })

  it('waits for the last animation before showing results', () => {
    const six = [6, 6, 6, 6, 6, 6].reduce(instant, newRound())
    const end = reduceRound(six, {
      type: 'select',
      tier: tiers[6],
      instant: false,
      run: six.run,
      slot: 6,
    })
    expect(end.phase).toBe('flight')
    expect(reduceRound(end, { type: 'settle', run: end.run, slot: 7 }).phase).toBe('results')
  })

  it('hydrates mid-round resume and completed recaps and switches to past rounds cleanly', () => {
    const resumed = reduceRound(initialRound, {
      type: 'hydrate',
      roundNumber: 3,
      phase: 'ready',
      outcomes: [tiers[6], tiers[1], tiers[0]],
      answers: ['Neptune', 'Mars', 'miss'],
      matched: ['Neptune', 'Mars', null],
    })
    expect(resumed.phase).toBe('ready')
    expect(resumed.roundNumber).toBe(3)
    expect(resumed.outcomes).toHaveLength(3)
    expect(resumed.answers).toEqual(['Neptune', 'Mars', 'miss'])

    const completed = reduceRound(resumed, {
      type: 'hydrate',
      roundNumber: 3,
      phase: 'results',
      outcomes: [tiers[6], tiers[6], tiers[6], tiers[6], tiers[6], tiers[6], tiers[6]],
      answers: ['a', 'b', 'c', 'd', 'e', 'f', 'g'],
      matched: ['A', 'B', 'C', 'D', 'E', 'F', 'G'],
    })
    expect(completed.phase).toBe('results')
    expect(total(completed.outcomes)).toBe(700)

    const rewinding = reduceRound(completed, {
      type: 'switch',
      roundNumber: 2,
      rewind: true,
      run: completed.run,
    })
    expect(rewinding.phase).toBe('rewind')
    expect(rewinding.pendingRound).toBe(2)
    const playingPast = reduceRound(rewinding, { type: 'returned', run: rewinding.run })
    expect(playingPast.phase).toBe('ready')
    expect(playingPast.roundNumber).toBe(2)
    expect(playingPast.outcomes).toEqual([])
    expect(playingPast.pendingRound).toBeUndefined()

    const instantSwitch = reduceRound(completed, {
      type: 'switch',
      roundNumber: 1,
      rewind: false,
      run: completed.run,
    })
    expect(instantSwitch.phase).toBe('ready')
    expect(instantSwitch.roundNumber).toBe(1)
    expect(instantSwitch.outcomes).toEqual([])
    expect(reduceRound(instantSwitch, { type: 'switch', roundNumber: 2, rewind: true, run: instantSwitch.run })).toBe(instantSwitch)

    expect(reduceRound(completed, {type:'start', run: completed.run})).toBe(completed)
    expect(reduceRound(completed, {type:'home'}).phase).toBe('home')
    expect(reduceRound(completed, { ...completed, phase: 'ready', type: 'hydrate' })).toBe(completed)
  })

  it('does not grant bonus points for combos', () => {
    const mixed = [tiers[6], tiers[0], tiers[4], tiers[3], tiers[5], tiers[2], tiers[1]]
    expect(total(mixed)).toBe(300)
    expect(boostChain([])).toBe(0)
    expect(boostChain(mixed)).toBe(0)
    expect(boostChain([...mixed, tiers[4], tiers[5], tiers[6]])).toBe(3)
    expect(boostChain([tiers[4], tiers[4], tiers[0]])).toBe(0)
  })
})
