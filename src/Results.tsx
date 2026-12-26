import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { sampleRound, sampleRounds } from './samples'
import type { CuratedAnswer } from './matching'
import { MAX_TT, metres, realm, tierByPoints, total, type Round } from './game'
import { ScoreDistribution } from './ScoreDistribution'

const compactResults = window.matchMedia('(max-width: 700px), (max-height: 660px)')
const REVIEW_TIER_ORDER = [100, 85, 60, 30, 15, 10] as const

function groupByTier(answers: readonly CuratedAnswer[]) {
  return REVIEW_TIER_ORDER.map((points) => ({
    tier: tierByPoints(points),
    items: answers.filter((entry) => entry.tier === points),
  })).filter((group) => group.items.length > 0)
}

function Breakdown({ round, compact }: { round: Round; compact: boolean }) {
  const [openRows, setOpenRows] = useState<ReadonlySet<number>>(() => new Set())
  const review = sampleRound(round.roundNumber)

  function toggleRow(index: number) {
    const opening = !openRows.has(index)
    setOpenRows((prev) => {
      const next = new Set(prev)
      if (opening) next.add(index)
      else next.delete(index)
      return next
    })
  }

  return (
    <div className="round-log" tabIndex={compact ? undefined : 0} role="region" aria-label="Review answers">
      <div className="breakdown-head" aria-hidden="true">
        <span>#</span>
        <span>Answer</span>
        <span>Tier</span>
        <span className="head-tt">TT</span>
        <span className="head-icon" />
      </div>
      <ol className="breakdown-list" aria-label="Round breakdown. Select a prompt to view its accepted answers">
        {round.outcomes.map((tier, index) => {
          const typed = round.answers[index]
          const canonical = round.matched[index]
          const display = typed
            ? canonical && canonical.toLowerCase() !== typed.toLowerCase()
              ? `${typed} (${canonical})`
              : typed
            : ''
          const isOpen = openRows.has(index)
          const promptReview = review.prompts[index]
          const panelId = `review-prompt-${round.roundNumber}-${index}`
          return (
            <li key={index} className={isOpen ? 'open' : ''}>
              <button
                type="button"
                className="breakdown-row"
                aria-expanded={isOpen}
                aria-controls={isOpen ? panelId : undefined}
                aria-label={`Prompt ${index + 1}: ${display || 'No answer'}, ${tier.name}, ${tier.points} TT. ${isOpen ? 'Hide' : 'Show'} prompt and correct answers`}
                onClick={() => toggleRow(index)}
              >
                <span className="row-num">{index + 1}</span>
                <span className="row-answer" dir="auto">
                  {display || <span className="row-empty">No answer</span>}
                </span>
                <span className="row-tier" style={{ color: tier.color }}>
                  {tier.name}
                </span>
                <span className="row-tt">{tier.points}</span>
                <span className="row-toggle" aria-hidden="true">
                  {isOpen ? '−' : '+'}
                </span>
              </button>
              {isOpen && (
                <div id={panelId} className="review-detail">
                  {promptReview && (
                    <>
                      <p className="review-prompt-text">{promptReview.text}</p>
                      <div className="review-tiers">
                        {groupByTier(promptReview.answers).map((group) => (
                          <div key={group.tier.points} className="review-tier">
                            <span className="review-tier-label" style={{ color: group.tier.color }}>
                              {group.tier.name} · {group.tier.points} TT
                            </span>
                            <ul className="review-chips">
                              {group.items.map((item) => {
                                const isMatch =
                                  canonical !== null &&
                                  item.canonical.toLowerCase() === canonical.toLowerCase()
                                return (
                                  <li
                                    key={item.canonical}
                                    className={`review-chip ${isMatch ? 'matched' : ''}`}
                                    style={{ borderColor: isMatch ? group.tier.color : undefined }}
                                  >
                                    <span>{item.canonical}</span>
                                    {isMatch && (
                                      <>
                                        {' '}
                                        <b className="you-tag">YOU</b>
                                      </>
                                    )}
                                  </li>
                                )
                              })}
                            </ul>
                          </div>
                        ))}
                      </div>
                    </>
                  )}
                </div>
              )}
            </li>
          )
        })}
      </ol>
      <p className="review-hint">Click any prompt row to view the question and all tier answers.</p>
    </div>
  )
}

function CopyResults({ text }: { text: string }) {
  const [state, setState] = useState<'idle' | 'copied' | 'manual'>('idle')
  const dialog = useRef<HTMLDialogElement>(null)
  const button = useRef<HTMLButtonElement>(null)

  useLayoutEffect(() => {
    if (state !== 'manual' || !dialog.current || dialog.current.open) return
    dialog.current.showModal()
    const field = dialog.current.querySelector('textarea')
    field?.focus()
    field?.select()
  }, [state])

  useEffect(() => {
    if (state !== 'copied') return
    const id = window.setTimeout(() => setState('idle'), 2200)
    return () => window.clearTimeout(id)
  }, [state])

  async function copy() {
    try {
      await navigator.clipboard.writeText(text)
      setState('copied')
    } catch {
      if (!button.current || button.current.closest('[inert]') || document.querySelector('dialog[open]')) return
      setState('manual')
    }
  }

  return (
    <>
      <button ref={button} type="button" className="copy-results" onClick={copy} aria-live="polite">
        {state === 'copied' ? 'Copied!' : 'Copy results'}
      </button>
      {state === 'manual' && (
        <dialog className="manual-copy" ref={dialog} aria-labelledby="copy-title" onClose={() => setState('idle')}>
          <header>
            <h2 id="copy-title">Copy results</h2>
            <form method="dialog">
              <button aria-label="Close copy dialog">×</button>
            </form>
          </header>
          <label htmlFor="copy-text">Clipboard unavailable. Select and copy your score below.</label>
          <textarea id="copy-text" readOnly value={text} />
        </dialog>
      )}
    </>
  )
}

export function Results({
  round,
  onSelectRound,
}: {
  round: Round
  onSelectRound: (roundNumber: number) => void
}) {
  const [compact, setCompact] = useState(compactResults.matches)
  useEffect(() => {
    const update = () => setCompact(compactResults.matches)
    compactResults.addEventListener('change', update)
    return () => compactResults.removeEventListener('change', update)
  }, [])
  const tt = total(round.outcomes)
  const region = realm(tt)
  const destination = region ? `${region} reached` : ''
  const summary = [
    `One in Lumenion demo #${round.roundNumber} • ${tt} / ${MAX_TT} TT`,
    [metres(tt), region].filter(Boolean).join(' · '),
    round.outcomes.map((tier) => tier.points).join(' · '),
  ].join('\n')

  return (
    <div className="results">
      <div className="result-data" tabIndex={compact ? 0 : undefined} role="region" aria-label="Sample comparison and answers">
        <div className="finish-score">
          <strong>
            {tt} / {MAX_TT} TT
          </strong>
          <span>{tt === MAX_TT ? 'Perfect round! Galaxy reached.' : destination}</span>
          <small>{metres(tt)} climbed</small>
        </div>
        <ScoreDistribution tt={tt} counts={sampleRound(round.roundNumber).counts} />
        <Breakdown key={`breakdown-${round.run}-${round.roundNumber}`} round={round} compact={compact} />
      </div>
      <div className="result-actions">
        <CopyResults key={`copy-${round.run}-${round.roundNumber}`} text={summary} />
      </div>
      <section className="round-hub" aria-label="Sample rounds">
        <div className="round-tabs">
          {sampleRounds.map(({ number }) => (
            <button key={number} type="button" className="round-tab open" onClick={() => onSelectRound(number)}>
              <span className="round-tab-title">{number === round.roundNumber ? 'Replay' : 'Play'} round {number}</span>
              <strong className="round-tab-status" aria-hidden="true">→</strong>
            </button>
          ))}
        </div>
      </section>
    </div>
  )
}
