import { useEffect, useEffectEvent, useState, type Dispatch } from 'react'
import { MAX_GAIN, PROMPTS, total, type Action, type Round, type Tier } from './game'

const motionPreference = window.matchMedia('(prefers-reduced-motion: reduce)')

export function useMotion() {
  const [paused, setPaused] = useState(motionPreference.matches)
  const [gentle, setGentle] = useState(false)
  useEffect(() => {
    const update = (event: MediaQueryListEvent) => setPaused(event.matches)
    motionPreference.addEventListener('change', update)
    return () => motionPreference.removeEventListener('change', update)
  }, [])
  function setMode(mode: 'Full' | 'Gentle' | 'Off') {
    setPaused(mode === 'Off')
    if (mode !== 'Off') setGentle(mode === 'Gentle')
  }
  return { paused, gentle, setMode, toggleMotion: () => setPaused(value => !value) }
}

export const rewindMs = (tt: number) => 520 + tt * 1.6

function flightPose(tier: Tier, elapsed: number, slot: number, gentle: boolean) {
  const charge = tier.points === MAX_GAIN ? 380 : 0
  const t = Math.max(0, (elapsed - charge) / (tier.ms - charge))
  const progress = t * t * (3 - 2 * t)
  const turns = tier.points === MAX_GAIN ? 2 : tier.points >= 60 ? 1 : 0
  const direction = slot % 2 ? 1 : -1
  const rotation = turns && !gentle
    ? 360 * turns * progress
    : Math.sin(progress * 2 * Math.PI) * (12 + tier.points * 0.65)
  const arc = Math.sin(progress * Math.PI)
  const lift = arc * (tier.points ? 30 + tier.points * 0.6 : -18)
  const amount = gentle ? 0.35 : 1
  const squash = tier.points ? 1 : 1 - arc * amount * 0.22
  return {
    progress,
    transform: `translateY(calc(${-lift * amount}% * var(--climb-scale, 1))) rotate(${rotation * amount * direction}deg) scaleY(${squash})`,
  }
}

// The reducer owns every award. Frames only interpolate between two committed scores.
export function useFlight(
  round: Round,
  paused: boolean,
  dispatch: Dispatch<Action>,
  gentle: boolean,
  land: (animate: boolean) => void,
  onTierPass?: () => void,
  onLandSound?: (points: number, finalSlot: boolean, returning: boolean) => void,
) {
  const { run, phase, outcomes } = round
  const slot = outcomes.length
  const tier = phase === 'flight' ? outcomes.at(-1) : undefined
  const tt = total(outcomes)
  const returning = phase === 'rewind'
  const duration = returning ? rewindMs(tt) : (tier?.ms ?? 0)
  const onLand = useEffectEvent(land)
  const onPass = useEffectEvent(() => onTierPass?.())
  const onFinishSound = useEffectEvent((pts: number, isFinal: boolean, isReturn: boolean) => {
    onLandSound?.(pts, isFinal, isReturn)
  })
  const getProgress = useEffectEvent((activeTier: Tier, elapsed: number) =>
    flightPose(activeTier, elapsed, slot, gentle).progress,
  )
  const [frame, setFrame] = useState({ run: 0, slot: 0, phase, elapsed: 0 })

  useEffect(() => {
    if (!duration) return
    const points = tier?.points ?? 0
    const finish = () => {
      onLand(!returning && !paused && slot < PROMPTS)
      onFinishSound(points, slot === PROMPTS, returning)
      dispatch(returning ? { type: 'returned', run } : { type: 'settle', run, slot })
    }
    if (paused) return finish()
    const start = performance.now()
    const marks = !returning && points >= 60 ? [30, 60, 85, 100].filter((m) => m <= points) : []
    let passed = 0
    let id = requestAnimationFrame(tick)
    function tick(now: number) {
      const elapsed = Math.max(0, now - start)
      if (elapsed >= duration) return finish()
      if (marks.length && tier) {
        const progress = getProgress(tier, elapsed)
        const currentGain = points * progress
        while (passed < marks.length && currentGain >= marks[passed] - 1) {
          passed++
          onPass()
        }
      }
      setFrame({ run, slot, phase, elapsed })
      id = requestAnimationFrame(tick)
    }
    return () => cancelAnimationFrame(id)
  }, [dispatch, paused, run, slot, duration, returning, phase, tier])

  const sameFlight = frame.run === run && frame.slot === slot && frame.phase === phase
  const elapsed = sameFlight ? frame.elapsed : 0
  if (returning) {
    const t = paused ? 1 : Math.min(1, elapsed / duration)
    const progress = t * t * (3 - 2 * t)
    return {
      tt: tt * (1 - progress),
      transform: gentle ? 'none' : `translateY(${Math.sin(progress * Math.PI) * 42}%) rotate(${-360 * progress}deg)`,
    }
  }
  if (!tier || paused) return { tt, transform: 'none' }
  const { progress, transform } = flightPose(tier, elapsed, slot, gentle)
  return { tt: tt - tier.points * (1 - progress), transform }
}
