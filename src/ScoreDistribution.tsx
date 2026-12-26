import { memo } from 'react'
import { density, percentageBelow, type Counts } from './comparison'
import { MAX_TT } from './game'

const left = 18
const width = 324
const base = 82
const x = (score: number) => left + (score * width) / MAX_TT

const Curve = memo(function Curve({ tt, counts }: { tt: number; counts: Counts }) {
  const values = Array.from({ length: MAX_TT / 5 + 1 }, (_, i) => density(i * 5, counts))
  const peak = Math.max(...values)
  const y = (value: number) => base - (70 * value) / peak
  const line = values.map((value, i) => `${i ? 'L' : 'M'}${x(i * 5)} ${y(value)}`).join(' ')
  const marker = x(tt)
  const height = y(density(tt, counts))
  return (
    <svg viewBox="0 0 360 139" role="img" aria-label={`Score distribution, your score: ${tt} TT`}>
      <defs>
        <linearGradient id="score-fill" x1="0" y1="0" x2="0" y2="1">
          <stop stopColor="#61e7f8" stopOpacity="0.32" />
          <stop offset="1" stopColor="#61e7f8" stopOpacity="0.025" />
        </linearGradient>
      </defs>
      <path d={`${line} V${base} H${left} Z`} fill="url(#score-fill)" />
      <path d={line} className="score-curve" fill="none" stroke="#75ecf1" strokeWidth="2.7" pathLength="1" />
      <line className="axis" x1={left} y1={base} x2={left + width} y2={base} stroke="#90a5c7" />
      {Array.from({ length: 8 }, (_, i) => (
        <g key={i}>
          <path d={`M${x(i * 100)} ${base}v5`} stroke="#90a5c7" />
          <text x={x(i * 100)} y="103" textAnchor="middle">
            {i * 100}
          </text>
        </g>
      ))}
      <path d={`M${marker} ${height}V${base + 6}`} stroke="#ff719d" strokeWidth="2" />
      <circle cx={marker} cy={height} r="5.5" fill="#ff719d" stroke="#330d32" strokeWidth="1.5" />
      <path d={`M${marker} 108l-4 6h8z`} fill="#ff719d" />
      <text x={Math.min(338, Math.max(22, marker))} y="131" className="you" textAnchor="middle">
        YOU
      </text>
    </svg>
  )
})

export function ScoreDistribution({ tt, counts }: { tt: number; counts: Counts }) {
  const opponents = Object.values(counts).reduce((sum, count) => sum + count, 0)
  if (!opponents) return null
  return (
    <figure className="comparison">
      <Curve tt={tt} counts={counts} />
      <figcaption>Higher than {percentageBelow(tt, counts)}% of {opponents} sample opponents</figcaption>
    </figure>
  )
}
