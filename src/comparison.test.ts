import { describe, expect, it } from 'vitest'
import { percentageBelow, previewCounts, density, validBoard } from './comparison'

describe('score comparison', () => {
  it('counts only strictly lower totals and never rounds a partial win to 100%', () => {
    expect(percentageBelow(130, { 65: 1, 130: 2, 450: 1 })).toBe(25)
    expect(percentageBelow(0, { 0: 1 })).toBe(0)
    expect(percentageBelow(700, { 685: 1 })).toBe(100)
    expect(percentageBelow(700, { 685: 999, 700: 1 })).toBe(99)
    expect(percentageBelow(300, {})).toBeNull()
  })
  it('uses all seven tier choices on each of seven prompts for the preview', () => {
    expect(Object.values(previewCounts).reduce((a, b) => a + b, 0)).toBe(823543)
    expect(previewCounts[0]).toBe(1)
    expect(previewCounts[700]).toBe(1)
    expect(previewCounts[699]).toBeUndefined()
    expect(density(130, { 130: 1 })).toBeGreaterThan(density(650, { 130: 1 }))
  })
  it('rejects impossible scores and invalid counts', () => {
    expect(validBoard({ counts: { 0: 3, 700: 2 }, own: 130 })).toBe(true)
    expect(validBoard({ counts: {}, own: null })).toBe(true)
    for (const value of [null, {}, { counts: null, own: null }, { counts: { 699: 1 }, own: null },
      { counts: { 65: -1 }, own: null }, { counts: {}, own: 1000 }]) expect(validBoard(value)).toBe(false)
  })
})
