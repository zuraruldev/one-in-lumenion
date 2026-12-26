import { useCallback, useEffect, useReducer, useRef, useState, type CSSProperties, type RefObject } from 'react'
import { sampleRound, tryAnswer } from './samples'
import ClickSpark, { type ClickSparkHandle } from './components/ClickSpark'
import Counter from './components/Counter'
import {
  boostChain,
  initialRound,
  MAX_GAIN,
  MAX_TT,
  reduceRound,
  tierByPoints,
  total,
} from './game'
import { MotionSettings, useKeyboardViewport } from './MotionSettings'
import { RoundPanel, Scoring } from './RoundPanel'
import { soundForPoints, useSound } from './sound'
import { useCountdown } from './useCountdown'
import { rewindMs, useFlight, useMotion } from './useFlight'
import { useSteering } from './useSteering'
import { Streaks, World } from './World'

function Title({ onStart }: { onStart: () => void }) {
  return (
    <section className="home">
      <h1 aria-label="One in Lumenion">
        <small>One in</small>Lumenion
      </h1>
      <button type="button" className="go" onClick={onStart}>Play demo</button>
      <p className="subtitle">Find the rare answers. Reach Galaxy.</p>
    </section>
  )
}

function useGame(dialogOpen: boolean) {
  const [round, dispatch] = useReducer(reduceRound, initialRound)
  const [rejection, setRejection] = useState<{ readonly message: string; readonly tick: number } | null>(null)
  const draftRef = useRef('')
  const lastTickRef = useRef('')
  const motion = useMotion()
  const audio = useSound()
  const steering = useSteering(round.phase, motion.gentle, motion.paused, () => audio.play('blub'))

  function selectRound(roundNumber: number) {
    if (round.phase !== 'home' && round.phase !== 'results') return
    const rewind = round.phase === 'results' && !motion.paused
    audio.unlock()
    audio.play(rewind ? 'surface' : 'begin')
    steering.reset('ready')
    setRejection(null)
    dispatch({ type: 'switch', run: round.run, roundNumber, rewind })
  }

  function submitAnswer(answer: string, button: HTMLButtonElement | null, timeout = false) {
    if (round.phase !== 'ready') return
    const slot = round.outcomes.length
    const questions = sampleRound(round.roundNumber).prompts
    const result = tryAnswer(questions[slot], answer, timeout)
    audio.unlock()
    if (!result) {
      audio.play('reject')
      steering.recoil()
      setRejection(prev => ({ message: 'Not on the list. Try again.', tick: (prev?.tick ?? 0) + 1 }))
      return
    }
    setRejection(null)
    if (!motion.paused) steering.aim(button, slot)
    const tier = tierByPoints(result.points)
    if (!result.points) audio.play('miss')
    else if (motion.paused) audio.play(soundForPoints(result.points))
    else audio.play('sink')
    if (slot + 1 === questions.length && motion.paused) audio.play('surface')
    dispatch({
      type: 'select', tier, answer: result.points ? answer : '', matchedCanonical: result.matchedCanonical,
      instant: motion.paused, run: round.run, slot,
    })
  }

  const setDraft = useCallback((value: string) => {
    draftRef.current = value
  }, [])

  const clearRejection = useCallback(() => {
    setRejection(null)
  }, [])

  const handleEmptySubmit = useCallback(() => {
    audio.unlock()
    audio.play('reject')
    steering.recoil()
  }, [audio, steering])

  const countdownSlot = round.outcomes.length - (round.phase === 'flight' ? 1 : 0)
  const countdownKey = `${round.run}-${round.roundNumber}-${countdownSlot}`
  const countdown = useCountdown(
    countdownKey,
    round.phase === 'ready' && !dialogOpen,
    () => {
      void submitAnswer(draftRef.current.trim(), null, true)
    },
  )

  useEffect(() => {
    if (round.phase !== 'ready' || dialogOpen) return
    if (countdown.seconds > 0 && countdown.seconds <= 3) {
      const token = `${countdownKey}:${countdown.seconds}`
      if (lastTickRef.current !== token) {
        lastTickRef.current = token
        audio.play('tick', false)
      }
    }
  }, [audio, countdown.seconds, countdownKey, dialogOpen, round.phase])

  useEffect(() => {
    setRejection(null)
  }, [round.run, round.outcomes.length])

  return {
    round, rejection, motion, audio, steering, countdown, dispatch,
    selectRound, submitAnswer, handleEmptySubmit, clearRejection, setDraft,
  }
}

type Game = ReturnType<typeof useGame>

function Scene({
  game,
  showScoring,
  showSettings,
  lumeRef,
}: {
  game: Game
  showScoring: () => void
  showSettings: () => void
  lumeRef: RefObject<HTMLButtonElement | null>
}) {
  const { round, motion, audio, steering, dispatch } = game
  const pose = useFlight(
    round,
    motion.paused,
    dispatch,
    motion.gentle,
    steering.land,
    () => audio.play('tier'),
    (pts, finalSlot, returning) => {
      if (returning) {
        audio.play('begin')
        return
      }
      if (pts > 0) audio.play(soundForPoints(pts))
      if (finalSlot) audio.play('surface')
    },
  )
  const combo = boostChain(round.outcomes)
  const returning = round.phase === 'rewind'
  const score = total(round.outcomes)
  const committed = returning ? 0 : score
  const latest = round.outcomes.at(-1)
  const rollDuration = returning
    ? rewindMs(score) / 1000
    : Math.min(1.35, Math.max(0.45, (latest?.ms ?? 0) / 2200))
  const label = motion.paused ? 'Resume motion' : 'Pause motion'
  const soundLabel = audio.muted ? 'Turn sound on' : 'Turn sound off'
  return (
    <>
      <World tt={pose.tt} />
      <div aria-hidden="true" className="flight-field" {...steering.pointer} />
      <header className="hud">
        <div>
          <div className="score">
            <img src="./art/time-travel.webp" alt="" width="32" height="35" />
            <Counter
              value={committed}
              suffix=" TT"
              fontSize="inherit"
              textColor="inherit"
              direction="auto"
              duration={rollDuration}
              bounce={0.16}
              motionBlur={false}
              intro={false}
              fade={0.16}
              padding={8}
              disabled={motion.paused}
            />
            <small>/ {MAX_TT}</small>
          </div>
          <span className="alt">
            <Counter
              value={committed * 10}
              suffix=" m"
              fontSize="inherit"
              textColor="inherit"
              direction="auto"
              duration={rollDuration}
              bounce={0.12}
              motionBlur={false}
              intro={false}
              fade={0.14}
              padding={4}
              disabled={motion.paused}
            />
          </span>
        </div>
        <div className="tools">
          <button className="help" aria-haspopup="dialog" onClick={showScoring}>
            Scoring
          </button>
          <button
            className="sound-toggle"
            aria-pressed={audio.muted}
            aria-label="Mute sound"
            title={soundLabel}
            onClick={audio.toggleMute}
          >
            <svg viewBox="0 0 20 16" width="22" height="18" fill="currentColor" shapeRendering="crispEdges" aria-hidden="true">
              <path d="M2 6h3l4-4v12l-4-4H2z" />
              {audio.muted ? (
                <path d="m12 5 5 6m0-6-5 6" stroke="currentColor" strokeWidth="2" />
              ) : (
                <path d="M11 6h2v4h-2zm4-3h2v10h-2z" />
              )}
            </svg>
          </button>
          <button
            className="settings-trigger"
            aria-label="Motion settings"
            title="Motion settings"
            aria-haspopup="dialog"
            onClick={showSettings}
          >
            <svg viewBox="0 0 20 20" width="22" height="22" fill="currentColor" aria-hidden="true">
              <path d="M1 4h18v2H1zm0 10h18v2H1zM5 2h4v6H5zm6 10h4v6h-4z" />
            </svg>
          </button>
          <button className="motion" aria-label={label} title={label} onClick={motion.toggleMotion} />
        </div>
      </header>
      <button
        ref={lumeRef}
        className={`lume ${steering.dragging ? 'dragging' : ''} ${steering.hopping && !motion.paused ? 'hopping' : ''} ${steering.recoiling && !motion.paused && !motion.gentle ? 'recoiling' : ''}`}
        data-edge={steering.atEdge || undefined}
        {...steering.pointer}
        style={
          {
            left: steering.position,
            top: steering.topPosition,
            '--compact-position': steering.compactPosition,
            rotate: steering.lean,
            transform: pose.transform,
          } as CSSProperties
        }
        onClick={(event) => {
          if (event.detail === 0) steering.nudge()
        }}
        aria-label="Move Lume. Drag anywhere or use arrow keys"
        aria-keyshortcuts="ArrowLeft ArrowRight ArrowUp ArrowDown"
        title="Click or drag Lume anywhere, or use arrow keys"
      >
        {round.phase === 'flight' && combo >= 2 && !motion.paused && (
          <span className="combo-trail" aria-hidden="true">
            {Array.from({ length: combo + 1 }, (_, index) => (
              <i key={index} />
            ))}
          </span>
        )}
        <span
          className="spring"
          onAnimationEnd={(event) => {
            if (event.animationName === 'spring-across') steering.endHop()
            if (event.animationName === 'lume-recoil') steering.endRecoil()
          }}
        >
          <span className="sprite">
            <img draggable={false} src="./art/lume.png" width="743" height="741" alt="" />
            <img className="gold" draggable={false} src="./art/lume-gold.png" width="128" height="128" alt="" />
          </span>
        </span>
      </button>
    </>
  )
}

export default function App() {
  const [dialogOpen, setDialogOpen] = useState(false)
  const game = useGame(dialogOpen)
  const {
    round,
    rejection,
    motion,
    steering,
    countdown,
    selectRound,
    submitAnswer,
    handleEmptySubmit,
    clearRejection,
    setDraft,
  } = game
  const dialog = useRef<HTMLDialogElement>(null)
  const settings = useRef<HTMLDialogElement>(null)
  const combo = boostChain(round.outcomes)
  const sparkRef = useRef<ClickSparkHandle>(null)
  const mainRef = useRef<HTMLElement>(null)
  useKeyboardViewport(mainRef)
  const lumeRef = useRef<HTMLButtonElement>(null)
  const flight = round.phase === 'flight' && !motion.paused
  const latest = round.outcomes.at(-1)
  const latestAnswer = round.answers.at(-1) ?? ''
  const points = latest?.points ?? 0
  const perfect = round.phase === 'results' && total(round.outcomes) === MAX_TT
  const effects = [
    motion.paused && 'still',
    motion.gentle && 'gentle',
    points === MAX_GAIN && round.phase !== 'rewind' && 'golden',
    perfect && 'perfect',
    flight && 'flying',
    flight && points === MAX_GAIN && 'impact',
  ]
    .filter(Boolean)
    .join(' ')
  const colors = {
    '--reward': latest?.color,
    '--speed': `${1.45 - points * 0.009}s`,
    '--landing': `${Math.max(0, (latest?.ms ?? 0) - 260)}ms`,
  } as CSSProperties
  const sparkColors = latest ? [latest.color, '#fff8de', '#ffdc55'] : ['#ffdc55', '#fff8de', '#b3e7ff']

  useEffect(() => {
    if (!flight || points !== MAX_GAIN) return
    const lume = lumeRef.current
    const main = mainRef.current
    if (!lume || !main) return
    const rect = lume.getBoundingClientRect()
    const stage = main.getBoundingClientRect()
    sparkRef.current?.spark(
      rect.left - stage.left + rect.width / 2,
      rect.top - stage.top + rect.height / 2,
    )
  }, [flight, points, round.outcomes.length, round.run])

  return (
    <ClickSpark
      ref={sparkRef}
      className="spark-stage"
      shape="star"
      sparkColor={sparkColors}
      sparkSize={16}
      sparkRadius={46}
      sparkCount={points === MAX_GAIN ? 14 : 10}
      duration={520}
      glow={0.35}
      ring={points === MAX_GAIN}
      disabled={motion.paused || motion.gentle}
    >
      <main ref={mainRef} className={effects} style={colors} data-state={round.phase}>
        <Scene
          game={game}
          showSettings={() => {
            if (!settings.current || settings.current.open) return
            settings.current.showModal()
            setDialogOpen(true)
          }}
          showScoring={() => {
            if (!dialog.current || dialog.current.open) return
            dialog.current.showModal()
            setDialogOpen(true)
          }}
          lumeRef={lumeRef}
        />
        {flight && latest && (
          <>
            <Streaks points={points} />
            <div className="gain">
              {latestAnswer && <span className="answer-echo">“{latestAnswer}”</span>}
              {latest.name} +{points} TT
              {combo >= 2 && <span className="combo-text">{combo}× combo</span>}
            </div>
          </>
        )}
        {round.phase === 'home' ? (
          <Title onStart={() => selectRound(1)} />
        ) : (
          <>
            <h1 className="sr">One in Lumenion</h1>
            <RoundPanel
              round={round}
              countdown={countdown}
              paused={motion.paused}
              rejection={rejection}
              onSubmit={(answer, button) => {
                void submitAnswer(answer, button, countdown.seconds === 0)
              }}
              onEmptySubmit={handleEmptySubmit}
              onClearRejection={clearRejection}
              onDraftChange={setDraft}
              onType={steering.react}
              onSelectRound={selectRound}
            />
          </>
        )}
        <Scoring ref={dialog} onClose={() => setDialogOpen(false)} />
        <MotionSettings ref={settings} motion={motion} onClose={() => setDialogOpen(false)} />
      </main>
    </ClickSpark>
  )
}
