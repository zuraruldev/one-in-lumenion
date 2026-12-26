import { describe, expect, it } from 'vitest'
import { validBoard } from './comparison'
import { compactAnswer, gradeAnswer, normalizeAnswer } from './matching'
import { sampleRound, sampleRounds, tryAnswer } from './samples'
import { MAX_TT, PROMPTS } from './game'

describe('demo rounds', () => {
  it('offers two complete, winnable rounds with valid sample boards and unambiguous spellings', () => {
    expect(sampleRounds).toHaveLength(2)
    expect(sampleRound(1)).toBe(sampleRounds[0])
    expect(() => sampleRound(3)).toThrow(RangeError)
    for (const round of sampleRounds) {
      expect(round.prompts).toHaveLength(PROMPTS)
      expect(validBoard({ counts: round.counts, own: null })).toBe(true)
      let best = 0
      for (const prompt of round.prompts) {
        const top = prompt.answers.filter(a => a.tier === 100)
        expect(top).toHaveLength(1)
        const exactOwner = new Map<string, number>()
        const compactOwner = new Map<string, number>()
        prompt.answers.forEach((answer, index) => {
          for (const spelling of [answer.canonical, ...answer.aliases]) {
            const norm = normalizeAnswer(spelling)
            expect(norm.length).toBeGreaterThan(0)
            expect(exactOwner.get(norm) ?? index).toBe(index)
            exactOwner.set(norm, index)
            const comp = compactAnswer(norm)
            if (comp.length >= 4) {
              expect(compactOwner.get(comp) ?? index).toBe(index)
              compactOwner.set(comp, index)
            }
            expect(tryAnswer(prompt, spelling, false)).toEqual({ points: answer.tier, matchedCanonical: answer.canonical })
          }
        })
        best += gradeAnswer(prompt, top[0].canonical).points
      }
      expect(best).toBe(MAX_TT)
    }
  })

  it('allows retries, recognizes an unambiguous typo and grades a final draft on timeout', () => {
    const planet = sampleRounds[0].prompts[0]
    expect(tryAnswer(planet, 'Pluto', false)).toBeNull()
    expect(tryAnswer(planet, 'Pluto', true)).toEqual({ points: 0, matchedCanonical: null })
    expect(tryAnswer(planet, '', true)?.points).toBe(0)
    expect(tryAnswer(planet, 'neptuen', false)?.points).toBe(100)
    expect(tryAnswer(planet, '  NEPTUNE! ', true)?.points).toBe(100)
    expect(tryAnswer(planet, 'neptune2', false)).toBeNull()

    // Short chemical symbols, units, and 3-letter month/day aliases require exact matches
    const elements = sampleRounds[0].prompts[2]
    const units = sampleRounds[0].prompts[3]
    const days = sampleRounds[0].prompts[6]
    const months = sampleRounds[1].prompts[6]
    expect(tryAnswer(elements, 'Be', false)?.points).toBe(100)
    expect(tryAnswer(elements, 'Ba', false)).toBeNull()
    expect(tryAnswer(units, 'cd', false)?.points).toBe(100)
    expect(tryAnswer(units, 'cm', false)).toBeNull()
    expect(tryAnswer(units, 'km', false)).toBeNull()
    expect(tryAnswer(units, 'vol', false)).toBeNull()
    expect(tryAnswer(months, 'Jun', false)?.points).toBe(30)
    expect(tryAnswer(months, 'Jul', false)).toBeNull()
    expect(tryAnswer(months, 'Jan', false)).toBeNull()
    expect(tryAnswer(days, 'Mon', false)?.points).toBe(10)
    expect(tryAnswer(days, 'Man', false)).toBeNull()
  })
})
