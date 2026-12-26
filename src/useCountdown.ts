import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { PROMPT_SECONDS } from './game'

const DURATION_MS = PROMPT_SECONDS * 1000

export function useCountdown(
  key: string,
  active: boolean,
  onExpire: () => void,
  durationMs = DURATION_MS,
) {
  const initialSeconds = Math.ceil(durationMs / 1000)
  const [state, setState] = useState({ key, seconds: initialSeconds })
  const onExpireRef = useRef(onExpire)
  const remainingRef = useRef(durationMs)
  const expiredKey = useRef('')
  const barRef = useRef<HTMLSpanElement>(null)

  const seconds = state.key === key ? state.seconds : initialSeconds

  useEffect(() => {
    onExpireRef.current = onExpire
  }, [onExpire])

  useLayoutEffect(() => {
    remainingRef.current = durationMs
    expiredKey.current = ''
    if (barRef.current) barRef.current.style.transform = 'scaleX(1)'
  }, [key, durationMs])

  useEffect(() => {
    if (!active) return
    let last = performance.now()
    let id = requestAnimationFrame(tick)
    function tick(now: number) {
      const delta = Math.max(0, now - last)
      last = now
      const next = Math.max(0, remainingRef.current - delta)
      remainingRef.current = next
      const fraction = durationMs > 0 ? Math.max(0, Math.min(1, next / durationMs)) : 0
      if (barRef.current) barRef.current.style.transform = `scaleX(${fraction})`
      const nextSeconds = Math.ceil(next / 1000)
      setState((prev) =>
        prev.key === key && prev.seconds === nextSeconds ? prev : { key, seconds: nextSeconds },
      )
      if (next <= 0) {
        if (expiredKey.current !== key) {
          expiredKey.current = key
          onExpireRef.current()
        }
        return
      }
      id = requestAnimationFrame(tick)
    }
    return () => cancelAnimationFrame(id)
  }, [active, key, durationMs])

  return { seconds, barRef }
}
