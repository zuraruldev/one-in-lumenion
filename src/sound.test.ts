import { afterEach, describe, expect, it, vi } from 'vitest'
import { SOUND_CUES, SoundEngine, soundForPoints, type SoundEventName } from './sound.ts'

function createFakeAudioContext() {
  const oscillators: { type: string; freq: number[]; ramp: number[]; started: number; stopped: number }[] = []
  const buffers: { length: number; started: number; stopped: number }[] = []
  const filters: { type: string; freq: number[]; ramp: number[] }[] = []
  const gains: { value: number; targets: number[]; ramps: number[] }[] = []
  let state: AudioContextState = 'running'

  const ctx = {
    sampleRate: 48000,
    currentTime: 1,
    destination: {},
    get state() {
      return state
    },
    setState(next: AudioContextState) {
      state = next
    },
    resume: vi.fn(async () => {
      state = 'running'
    }),
    suspend: vi.fn(async () => {
      state = 'suspended'
    }),
    createGain: vi.fn(() => {
      const g = { value: 1, targets: [] as number[], ramps: [] as number[] }
      gains.push(g)
      return {
        gain: {
          get value() {
            return g.value
          },
          set value(v: number) {
            g.value = v
          },
          setValueAtTime: (v: number) => g.ramps.push(v),
          linearRampToValueAtTime: (v: number) => g.ramps.push(v),
          exponentialRampToValueAtTime: (v: number) => g.ramps.push(v),
          setTargetAtTime: (v: number) => g.targets.push(v),
        },
        connect: vi.fn(),
      }
    }),
    createOscillator: vi.fn(() => {
      const o = { type: 'sine', freq: [] as number[], ramp: [] as number[], started: -1, stopped: -1 }
      oscillators.push(o)
      return {
        get type() {
          return o.type
        },
        set type(v: string) {
          o.type = v
        },
        frequency: {
          setValueAtTime: (v: number) => o.freq.push(v),
          exponentialRampToValueAtTime: (v: number) => o.ramp.push(v),
        },
        connect: vi.fn(),
        start: (t: number) => {
          o.started = t
        },
        stop: (t: number) => {
          o.stopped = t
        },
      }
    }),
    createBuffer: vi.fn((_channels: number, length: number) => ({
      getChannelData: () => new Float32Array(length),
    })),
    createBufferSource: vi.fn(() => {
      const b = { length: 0, started: -1, stopped: -1 }
      buffers.push(b)
      return {
        set buffer(buf: { getChannelData: () => Float32Array }) {
          b.length = buf.getChannelData().length
        },
        connect: vi.fn(),
        start: (t: number) => {
          b.started = t
        },
        stop: (t: number) => {
          b.stopped = t
        },
      }
    }),
    createBiquadFilter: vi.fn(() => {
      const f = { type: 'lowpass', freq: [] as number[], ramp: [] as number[] }
      filters.push(f)
      return {
        get type() {
          return f.type
        },
        set type(v: string) {
          f.type = v
        },
        frequency: {
          set value(v: number) {
            f.freq.push(v)
          },
          setValueAtTime: (v: number) => f.freq.push(v),
          exponentialRampToValueAtTime: (v: number) => f.ramp.push(v),
        },
        connect: vi.fn(),
      }
    }),
  }

  return { ctx, oscillators, buffers, filters, gains }
}

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('OpenKrillion sound engine', () => {
  it('maps tier points to the matching OpenKrillion cue names', () => {
    expect(soundForPoints(0)).toBe('miss')
    expect(soundForPoints(10)).toBe('small')
    expect(soundForPoints(15)).toBe('small')
    expect(soundForPoints(30)).toBe('big')
    expect(soundForPoints(60)).toBe('big')
    expect(soundForPoints(85)).toBe('big')
    expect(soundForPoints(100)).toBe('krillion')
  })

  it('synthesizes every OpenKrillion cue cleanly and silences output when muted', async () => {
    const fake = createFakeAudioContext()
    vi.stubGlobal('window', {
      AudioContext: vi.fn(function () {
        return fake.ctx
      }),
    })

    const engine = new SoundEngine()
    await engine.init()

    for (const name of [...Object.keys(SOUND_CUES), 'blub']) {
      engine.event(name as SoundEventName)
    }

    expect(fake.oscillators.length).toBeGreaterThanOrEqual(20)
    expect(fake.buffers.length).toBeGreaterThanOrEqual(8)
    expect(fake.oscillators.some((o) => o.freq.includes(1150))).toBe(true)
    expect(fake.oscillators.some((o) => o.freq.includes(1568))).toBe(true)

    const oscBeforeMute = fake.oscillators.length
    engine.mute(true)
    expect(fake.gains[0].targets.at(-1)).toBe(0)
    engine.event('krillion')
    expect(fake.oscillators.length).toBe(oscBeforeMute)

    engine.mute(false)
    expect(fake.gains[0].targets.at(-1)).toBe(0.75)
    engine.event('submit')
    expect(fake.oscillators.length).toBe(oscBeforeMute + 1)
  })

  it('stays safe when Web Audio is unavailable', async () => {
    vi.stubGlobal('window', {})
    const engine = new SoundEngine()
    await expect(engine.init()).resolves.toBeUndefined()
    expect(() => engine.event('begin')).not.toThrow()
    expect(() => engine.mute(true)).not.toThrow()
  })
})
