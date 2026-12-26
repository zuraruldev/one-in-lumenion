import { useCallback, useEffect, useEffectEvent, useRef, useState, type PointerEvent } from 'react'
import { PROMPTS, type Round } from './game'

const compactQuery = window.matchMedia('(orientation: landscape) and (max-height: 530px)')
const wideQuery = window.matchMedia('(min-width: 1120px) and (min-height: 620px)')
const clamp = (value: number) => Math.max(-1, Math.min(1, value))

export type Spot = Readonly<{ x: number; y: number }>
type Pose = Readonly<{ x: number; y: number; lean: number }>

// Desktop waypoints span bottom corners, top corners, side flanks, and middle sky (clear of 780px deck on >=1120px).
export const DESKTOP_PLAY_SPOTS: readonly Spot[] = [
  { x: -0.95, y: 0.84 },
  { x: 0.92, y: -0.78 },
  { x: 0, y: -0.44 },
  { x: 0.95, y: 0.84 },
  { x: -0.92, y: -0.78 },
  { x: 0.9, y: 0.14 },
  { x: 0, y: -0.52 },
]

// Narrow/mobile waypoints roam corners and middle safely above the bottom prompt deck.
export const MOBILE_PLAY_SPOTS: readonly Spot[] = [
  { x: -0.88, y: 0.72 },
  { x: 0.88, y: -0.82 },
  { x: 0, y: 0.1 },
  { x: 0.88, y: 0.72 },
  { x: -0.88, y: -0.82 },
  { x: -0.42, y: 0.35 },
  { x: 0, y: -0.35 },
]

// Home screen lets Lume cruise all four corners and center.
export const HOME_SPOTS: readonly Spot[] = [
  { x: 0, y: -0.62 },
  { x: 0.86, y: -0.74 },
  { x: 0.88, y: 0.82 },
  { x: -0.88, y: 0.82 },
  { x: -0.86, y: -0.74 },
  { x: 0.14, y: -0.18 },
]

function pickNextSpot(current: Spot, spots: readonly Spot[], nextIndex: number): Spot {
  const candidate = spots[nextIndex % spots.length]
  if (Math.hypot(candidate.x - current.x, candidate.y - current.y) >= 0.45) return candidate
  let best = candidate
  let bestDist = -1
  for (const spot of spots) {
    const dist = Math.hypot(spot.x - current.x, spot.y - current.y)
    if (dist > bestDist) {
      bestDist = dist
      best = spot
    }
  }
  return best
}

function nextPose(prev: Pose, target: Spot): Pose {
  const x = clamp(target.x)
  const y = clamp(target.y)
  const dx = x - prev.x
  const lean = Math.abs(dx) > 0.02 ? clamp(dx * 1.4) * 16 : x * 10
  return { x, y, lean }
}

type Drag = { id: number; startX: number; startY: number; moved: boolean; onLume: boolean }

export function useSteering(
  phase: Round['phase'],
  gentle: boolean,
  paused: boolean,
  onPoke?: () => void,
) {
  const [pose, setPose] = useState<Pose>({ x: 0, y: -0.62, lean: 0 })
  const [hopping, setHopping] = useState(false)
  const [recoiling, setRecoiling] = useState(false)
  const landing = useRef<Spot | null>(null)
  const roamIndex = useRef(0)
  const [compact, setCompact] = useState(compactQuery.matches)
  const [wide, setWide] = useState(wideQuery.matches)
  const [dragging, setDragging] = useState(false)
  const drag = useRef<Drag | null>(null)
  const recoilFrame = useRef<number | null>(null)
  const firePoke = useEffectEvent(() => onPoke?.())

  const narrowLane = compact && (phase === 'results' || phase === 'rewind')
  const springEnabled = !gentle && !paused
  // Narrow screens during active play/results keep Lume in the open upper sky above the bottom deck.
  const upperBandOnly = !wide && phase !== 'home' && !compact

  useEffect(() => {
    if (!springEnabled) {
      if (recoilFrame.current !== null) {
        window.cancelAnimationFrame(recoilFrame.current)
        recoilFrame.current = null
      }
      setHopping(false)
      setRecoiling(false)
    }
    return () => {
      if (recoilFrame.current !== null) {
        window.cancelAnimationFrame(recoilFrame.current)
        recoilFrame.current = null
      }
    }
  }, [springEnabled])

  useEffect(() => {
    const onCompact = (event: MediaQueryListEvent) => setCompact(event.matches)
    const onWide = (event: MediaQueryListEvent) => setWide(event.matches)
    compactQuery.addEventListener('change', onCompact)
    wideQuery.addEventListener('change', onWide)
    return () => {
      compactQuery.removeEventListener('change', onCompact)
      wideQuery.removeEventListener('change', onWide)
    }
  }, [])

  const moveTo = useCallback(
    (next: Spot | ((current: Spot) => Spot), hop = false, clearLanding = true) => {
      if (clearLanding) landing.current = null
      setPose((prev) => nextPose(prev, typeof next === 'function' ? next(prev) : next))
      setHopping(hop && springEnabled)
    },
    [springEnabled],
  )

  const land = useCallback(
    (animate: boolean) => {
      const destination = landing.current
      landing.current = null
      if (animate && destination !== null) {
        moveTo(destination, true, false)
      }
    },
    [moveTo],
  )

  // Gentle autonomous roaming across corners & middle on the home screen.
  useEffect(() => {
    if (phase !== 'home' || !springEnabled || dragging) return
    const timer = window.setInterval(() => {
      if (drag.current || document.querySelector('dialog[open]')) return
      roamIndex.current = (roamIndex.current + 1) % HOME_SPOTS.length
      moveTo(HOME_SPOTS[roamIndex.current], true)
    }, 4600)
    return () => window.clearInterval(timer)
  }, [phase, springEnabled, dragging, moveTo])

  useEffect(() => {
    function keydown(event: KeyboardEvent) {
      if (
        event.isComposing ||
        event.altKey ||
        event.ctrlKey ||
        event.metaKey ||
        document.querySelector('dialog[open]')
      )
        return
      const target = event.target
      if (
        target instanceof HTMLTextAreaElement ||
        (target instanceof HTMLInputElement && !target.readOnly && target.value.length > 0) ||
        (target instanceof HTMLElement && target.isContentEditable)
      )
        return
      if (
        event.key !== 'ArrowLeft' &&
        event.key !== 'ArrowRight' &&
        event.key !== 'ArrowUp' &&
        event.key !== 'ArrowDown'
      )
        return
      event.preventDefault()
      const dx = event.key === 'ArrowLeft' ? -0.26 : event.key === 'ArrowRight' ? 0.26 : 0
      const dy = event.key === 'ArrowUp' ? -0.26 : event.key === 'ArrowDown' ? 0.26 : 0
      moveTo((value) => ({ x: clamp(value.x + dx), y: clamp(value.y + dy) }))
    }
    window.addEventListener('keydown', keydown)
    return () => window.removeEventListener('keydown', keydown)
  }, [moveTo])

  const [centreX, spreadX] = narrowLane ? [15.5, 6] : [50, 42]
  const [centreY, spreadY] = compact ? [44, 18] : upperBandOnly ? [23, 10] : [48, 35]

  function pointTo(clientX: number, clientY: number) {
    const besideKeyboard = compact && document.querySelector('main[data-keyboard]')
    const [originX, rangeX] = besideKeyboard ? [15.5, 6] : [centreX, spreadX]
    const w = Math.max(1, document.documentElement.clientWidth)
    const h = Math.max(1, document.documentElement.clientHeight)
    const nextX = clamp(((100 * clientX) / w - originX) / rangeX)
    const nextY = clamp(((100 * clientY) / h - centreY) / spreadY)
    moveTo({ x: nextX, y: nextY })
  }

  function onPointerDown(event: PointerEvent<HTMLElement>) {
    if (drag.current || event.button !== 0) return
    const onLume = event.currentTarget.tagName === 'BUTTON'
    event.currentTarget.setPointerCapture(event.pointerId)
    drag.current = { id: event.pointerId, startX: event.clientX, startY: event.clientY, moved: false, onLume }
    setDragging(true)
    if (!onLume) pointTo(event.clientX, event.clientY)
  }

  function onPointerMove(event: PointerEvent<HTMLElement>) {
    const active = drag.current
    if (active?.id !== event.pointerId) return
    const movedEnough =
      active.moved ||
      Math.hypot(event.clientX - active.startX, event.clientY - active.startY) > 4
    if (movedEnough) {
      drag.current = { ...active, moved: true }
      pointTo(event.clientX, event.clientY)
    }
  }

  function dartToNext() {
    const pool = phase === 'home' ? HOME_SPOTS : wide ? DESKTOP_PLAY_SPOTS : MOBILE_PLAY_SPOTS
    roamIndex.current = (roamIndex.current + 1) % pool.length
    const nextIdx = roamIndex.current
    firePoke()
    moveTo((current) => pickNextSpot(current, pool, nextIdx), true)
  }

  function release(event: PointerEvent<HTMLElement>) {
    const active = drag.current
    if (active?.id !== event.pointerId) return
    if (event.type === 'pointerup' && active.onLume && !active.moved) dartToNext()
    drag.current = null
    setDragging(false)
  }

  function aim(button: HTMLButtonElement | null, slot: number) {
    if (drag.current) return
    const pool = wide ? DESKTOP_PLAY_SPOTS : MOBILE_PLAY_SPOTS
    const nextSpot = pool[slot % pool.length]
    const rect = button?.getBoundingClientRect()
    const targetX = rect ? (rect.left * 2 + rect.width) / document.documentElement.clientWidth - 1 : 0
    const launchSpot: Spot =
      slot === PROMPTS - 1
        ? { x: 0, y: -0.52 }
        : {
            x: clamp(slot === 0 ? targetX * 0.5 : -nextSpot.x * 0.65),
            y: clamp(-nextSpot.y * 0.5),
          }
    landing.current = gentle ? { x: nextSpot.x * 0.4, y: -0.35 } : nextSpot
    setHopping(false)
    moveTo(
      (current) => (gentle ? { x: (current.x + nextSpot.x) * 0.35, y: -0.35 } : launchSpot),
      false,
      false,
    )
  }

  function react(step: number) {
    if (drag.current) return
    const dx = step % 2 === 0 ? 0.09 : -0.09
    const dy = step % 3 === 0 ? -0.07 : 0.06
    moveTo((current) => ({
      x: clamp(current.x + dx),
      y: clamp(current.y + dy),
    }))
  }

  function recoil() {
    if (!springEnabled) return
    if (recoilFrame.current !== null) {
      window.cancelAnimationFrame(recoilFrame.current)
      recoilFrame.current = null
    }
    setRecoiling(false)
    recoilFrame.current = window.requestAnimationFrame(() => {
      recoilFrame.current = null
      setRecoiling(true)
    })
    moveTo((current) => ({
      x: clamp(current.x + (current.x >= 0 ? -0.14 : 0.14)),
      y: clamp(current.y + 0.12),
    }))
  }

  const reset = useCallback(
    (targetPhase: Round['phase'] = 'ready') => {
      roamIndex.current = 0
      const startSpot =
        targetPhase === 'home'
          ? HOME_SPOTS[0]
          : wide
            ? { x: -0.9, y: 0.78 }
            : { x: 0, y: -0.15 }
      moveTo(startSpot, false)
    },
    [moveTo, wide],
  )

  return {
    position: narrowLane
      ? `${centreX + pose.x * spreadX}%`
      : `clamp(var(--edge), ${centreX + pose.x * spreadX}%, 100% - var(--edge))`,
    topPosition: compact
      ? `clamp(88px, ${centreY + pose.y * spreadY}%, calc(100% - 56px))`
      : upperBandOnly
        ? `clamp(var(--top-edge), ${centreY + pose.y * spreadY}%, 34%)`
        : `clamp(var(--top-edge), ${centreY + pose.y * spreadY}%, calc(100% - var(--bottom-edge)))`,
    compactPosition: `${15.5 + pose.x * 6}%`,
    atEdge: !narrowLane && Math.abs(pose.x) >= 0.84,
    lean: `${pose.lean}deg`,
    dragging,
    hopping,
    recoiling,
    land,
    endHop: () => setHopping(false),
    endRecoil: () => setRecoiling(false),
    aim,
    react,
    recoil,
    nudge: dartToNext,
    reset,
    pointer: {
      onPointerDown,
      onPointerMove,
      onPointerUp: release,
      onPointerCancel: release,
      onLostPointerCapture: release,
    },
  }
}
