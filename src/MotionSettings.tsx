import { useEffect, type Ref, type RefObject } from 'react'
import type { useMotion } from './useFlight'

const modes = [
  ['Full', 'Spins, trails and moving skies'],
  ['Gentle', 'Smaller hops without spins or trails'],
  ['Off', 'Instant climbs and transitions'],
] as const

interface Props {
  ref: Ref<HTMLDialogElement>
  motion: ReturnType<typeof useMotion>
  onClose: () => void
}

export function MotionSettings({ ref, motion, onClose }: Props) {
  const current = motion.paused ? 'Off' : motion.gentle ? 'Gentle' : 'Full'
  return (
    <dialog className="settings" ref={ref} aria-labelledby="settings-title" onClose={onClose}>
      <header>
        <h2 id="settings-title">Motion settings</h2>
        <form method="dialog"><button aria-label="Close motion settings">×</button></form>
      </header>
      <fieldset>
        <legend>Animation intensity</legend>
        {modes.map(([name, description]) => (
          <label key={name}>
            <input type="radio" name="intensity" aria-label={name} checked={current === name}
              onChange={() => motion.setMode(name)} aria-describedby={`mode-${name}`} />
            <span>{name}<small id={`mode-${name}`}>{description}</small></span>
          </label>
        ))}
      </fieldset>
      <p>Your score and time limit stay the same.</p>
    </dialog>
  )
}

export function useKeyboardViewport(main: RefObject<HTMLElement | null>) {
  useEffect(() => {
    const view = window.visualViewport
    const root = main.current
    if (!view || !root) return
    function reset() {
      root?.removeAttribute('data-keyboard')
      root?.style.removeProperty('--visible-height')
      root?.style.removeProperty('--keyboard-inset')
      root?.style.removeProperty('--visible-top')
    }
    const update = () => {
      const active = root.hasAttribute('data-keyboard') || document.activeElement?.id === 'answer-input'
      if (!active || view.scale !== 1 || window.innerHeight - view.height < 100) return reset()
      const top = view.offsetTop - root.getBoundingClientRect().top
      const inset = root.clientHeight - view.height - top
      root.setAttribute('data-keyboard', view.height < 280 ? 'short' : 'open')
      root.style.setProperty('--visible-top', `${top}px`)
      root.style.setProperty('--visible-height', `${view.height}px`)
      root.style.setProperty('--keyboard-inset', `${inset}px`)
    }
    update()
    view.addEventListener('resize', update)
    view.addEventListener('scroll', update)
    document.addEventListener('focusin', update)
    return () => {
      view.removeEventListener('resize', update)
      view.removeEventListener('scroll', update)
      document.removeEventListener('focusin', update)
      reset()
    }
  }, [main])
}
