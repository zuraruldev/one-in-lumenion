import { useLayoutEffect, useRef, useState, type FormEvent, type Ref } from 'react'
import { sampleRound } from './samples'
import {
  MAX_GAIN,
  MAX_ANSWER_CHARS,
  MAX_TT,
  PROMPT_SECONDS,
  PROMPTS,
  WARN_SECONDS,
  metres,
  realm,
  tiers,
  total,
  type Round,
} from './game'
import { Results } from './Results'

export function Scoring({ ref, onClose }: { ref: Ref<HTMLDialogElement>; onClose: () => void }) {
  return (
    <dialog ref={ref} aria-labelledby="rules" onClose={onClose}>
      <header>
        <h2 id="rules">How scoring works</h2>
        <form method="dialog">
          <button aria-label="Close scoring">×</button>
        </form>
      </header>
      <p>
        Each round has {PROMPTS} prompts, {PROMPT_SECONDS} seconds each. Every TT lifts Lume 10 metres.
      </p>
      <table>
        <thead>
          <tr>
            <th scope="col">Tier</th>
            <th scope="col">TT</th>
            <th scope="col">Ascent</th>
          </tr>
        </thead>
        <tbody>
          {tiers.map((tier) => (
            <tr key={tier.name}>
              <th scope="row">{tier.name}</th>
              <td>{tier.points}</td>
              <td>{metres(tier.points)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p>
        One answer per prompt earns {MAX_GAIN} TT. Find all {PROMPTS} to reach Galaxy at {MAX_TT} TT ({metres(MAX_TT)}).
      </p>
      <p>
        The demo uses fixed sample opponents. Your percentage counts only scores below yours.
      </p>
    </dialog>
  )
}

function Slots({ outcomes, current }: Pick<Round, 'outcomes'> & { current: number }) {
  return (
    <ol className="slots" aria-label="Prompt scores">
      {Array.from({ length: PROMPTS }, (_, index) => {
        const tier = outcomes[index]
        return (
          <li
            key={index}
            className={tier ? 'earned' : ''}
            aria-current={index === current ? 'step' : undefined}
            aria-label={`Prompt ${index + 1}: ${tier ? `${tier.name}, ${tier.points} TT` : 'unscored'}`}
          >
            {tier?.points ?? '–'}
          </li>
        )
      })}
    </ol>
  )
}

interface PanelProps {
  readonly round: Round
  readonly countdown: { seconds: number; barRef: Ref<HTMLSpanElement> }
  readonly paused: boolean
  readonly rejection: { readonly message: string; readonly tick: number } | null
  readonly onSubmit: (answer: string, button: HTMLButtonElement | null) => void
  readonly onEmptySubmit: () => void
  readonly onClearRejection: () => void
  readonly onDraftChange: (value: string) => void
  readonly onType: (length: number) => void
  readonly onSelectRound: (roundNumber: number) => void
}

export function RoundPanel({
  round,
  countdown,
  paused,
  rejection,
  onSubmit,
  onEmptySubmit,
  onClearRejection,
  onDraftChange,
  onType,
  onSelectRound,
}: PanelProps) {
  const panel = useRef<HTMLElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const submitRef = useRef<HTMLButtonElement>(null)
  const [answer, setAnswer] = useState('')
  const [rejected, setRejected] = useState(false)
  const [rejectTick, setRejectTick] = useState(0)
  const returning = round.phase === 'rewind'
  const done = round.phase === 'results' || returning
  const flying = round.phase === 'flight'
  const locked = flying
  const { outcomes } = round
  const last = outcomes.at(-1)
  const prompt = outcomes.length + (flying ? 0 : 1)
  const currentPrompt = sampleRound(round.roundNumber).prompts[prompt - 1]
  const heading = done
    ? `Round #${round.roundNumber} complete`
    : `Round #${round.roundNumber} · Prompt ${prompt} of ${PROMPTS}`
  const score = total(outcomes)
  const region = realm(score)
  const urgent = round.phase === 'ready' && countdown.seconds <= WARN_SECONDS
  const critical = round.phase === 'ready' && countdown.seconds <= 3
  const status =
    flying && last
      ? `${last.name}, +${last.points} TT.`
      : done
        ? `${last ? `${last.name}, +${last.points} TT. ` : ''}Round #${round.roundNumber} complete. ${score} TT${region ? `, ${region}` : ''}.`
        : `${last ? `${last.name}, +${last.points} TT. ${score} TT total.${region ? ` ${region}.` : ''} ` : ''}${heading}.`

  useLayoutEffect(() => {
    setAnswer('')
    onDraftChange('')
  }, [round.run, prompt, onDraftChange])

  useLayoutEffect(() => setRejected(false), [round.run, outcomes.length])

  useLayoutEffect(() => {
    if (!rejection || round.phase !== 'ready' || document.querySelector('dialog[open]')) return
    inputRef.current?.focus({ preventScroll: true })
    inputRef.current?.select()
  }, [rejection, round.phase])

  useLayoutEffect(() => {
    if (round.phase === 'rewind' || round.phase === 'flight') return
    if (panel.current) panel.current.scrollTop = 0
    if (document.querySelector('dialog[open]')) return
    if (done) {
      panel.current?.querySelector<HTMLButtonElement>('.copy-results')?.focus({ preventScroll: true })
    } else if (round.phase === 'ready') {
      inputRef.current?.focus({ preventScroll: true })
    }
  }, [done, round.phase, round.run, outcomes.length])

  function handleFormSubmit(event: FormEvent) {
    event.preventDefault()
    if (locked || done) return
    const trimmed = answer.trim()
    if (!trimmed) {
      setRejected(true)
      setRejectTick((tick) => tick + 1)
      onEmptySubmit()
      inputRef.current?.focus({ preventScroll: true })
      return
    }
    setRejected(false)
    onSubmit(trimmed, submitRef.current)
  }

  const errorText = rejected ? 'Type an answer before submitting.' : rejection?.message
  const activeShake = rejected || Boolean(rejection)
  const shakeCount = rejectTick + (rejection?.tick ?? 0)

  return (
    <section
      className={`deck ${done ? 'recap' : ''} ${urgent ? 'urgent' : ''} ${critical ? 'critical' : ''}`}
      data-final={flying && prompt === PROMPTS ? 'true' : undefined}
      inert={returning}
      ref={panel}
      aria-labelledby="progress"
    >
      <div className="round-head">
        <h2 id="progress">{heading}</h2>
        <div className="round-meta">
          <Slots outcomes={outcomes} current={done ? -1 : prompt - 1} />
          {!done && (
            <span className="timer" role="timer" aria-label={`${countdown.seconds} seconds remaining`}>
              {countdown.seconds}s
            </span>
          )}
        </div>
      </div>
      {!done && (
        <div
          className="timer-bar"
          role="progressbar"
          aria-label="Time remaining"
          aria-valuemin={0}
          aria-valuemax={PROMPT_SECONDS}
          aria-valuenow={countdown.seconds}
        >
          <span ref={countdown.barRef} />
        </div>
      )}
      {done ? (
        <Results
          round={round}
          onSelectRound={onSelectRound}
        />
      ) : (
        <>
          <div className="prompt-box">
            <label key={`${round.roundNumber}-${prompt}`} htmlFor="answer-input" className="prompt-text">
              {currentPrompt?.text ?? `Loading prompt ${prompt}...`}
            </label>
          </div>
          <form
            className={`answer-form ${activeShake && !paused ? (shakeCount % 2 === 0 ? 'shake-a' : 'shake-b') : ''}`}
            onSubmit={handleFormSubmit}
            noValidate
          >
            <input
              ref={inputRef}
              id="answer-input"
              type="text"
              maxLength={MAX_ANSWER_CHARS}
              value={answer}
              readOnly={locked}
              aria-disabled={locked}
              autoComplete="off"
              autoCapitalize="off"
              autoCorrect="off"
              enterKeyHint="send"
              spellCheck={false}
              placeholder="Type an answer"
              aria-invalid={Boolean(errorText)}
              aria-describedby={errorText ? 'answer-error' : undefined}
              onChange={(event) => {
                setAnswer(event.target.value)
                onDraftChange(event.target.value)
                if (rejected) setRejected(false)
                if (rejection) onClearRejection()
                if (!paused) onType(event.target.value.length)
              }}
            />
            <button ref={submitRef} type="submit" className="submit" aria-disabled={locked}>
              Submit
            </button>
          </form>
          {errorText && (
            <p id="answer-error" className="reject" role="alert">
              {errorText}
            </p>
          )}
        </>
      )}
      <div className="sr" role="status">
        {status}
      </div>
    </section>
  )
}
