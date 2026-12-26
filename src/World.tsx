import { memo, type CSSProperties } from 'react'
import { MAX_TT, realm } from './game'

const scenes = [
  ['sky.webp', 'sky-mobile.webp'],
  ['cloud-gate.webp'],
  ['upper.webp', 'upper-mobile.webp'],
  ['meteors.webp'],
  ['void.webp', 'void-mobile.webp'],
  ['timeglass.png'],
  ['eternal.webp', 'eternal-mobile.webp'],
  ['planet.png'],
  ['galaxy.webp', 'galaxy-mobile.webp'],
]
const spacing = 82

const landscape = scenes.map(([art, portrait], index) => (
  <picture key={art} style={{ top: `${-index * spacing}%` }}>
    {portrait && <source media="(orientation: portrait)" srcSet={`./art/${portrait}`} />}
    <img
      width={art.endsWith('.png') ? 512 : 1344}
      height={art.endsWith('.png') ? 288 : 756}
      src={`./art/${art}`}
      alt=""
      fetchPriority={index === 0 ? 'high' : 'low'}
      decoding="async"
    />
  </picture>
))

const stars = Array.from({ length: 76 }, (_, i) => (
  <i
    key={i}
    className="spark"
    style={{
      left: `${(i * 37.19) % 100}%`,
      top: `${(i * 73.73) % 100}%`,
      width: i % 11 ? 4 : 11,
      opacity: i % 4 === 0 ? 0.82 : 0.45,
    }}
  />
))

export const Streaks = memo(function Streaks({ points }: { points: number }) {
  return (
    <div className="streaks" aria-hidden="true">
      {Array.from({ length: Math.floor(points * 0.42) }, (_, i) => (
        <i
          key={i}
          style={{
            left: `${(i * 37.37 + 1) % 100}%`,
            animationDelay: `-${i * 0.117}s`,
            height: 4 + (i % 8) * 4,
            opacity: 0.32 + (i % 4) * 0.14,
          }}
        />
      ))}
    </div>
  )
})

const Atmosphere = memo(function Atmosphere({ region }: { region: string }) {
  return (
    <div className="atmosphere" data-realm={region}>
      {Array.from({ length: region === 'Eternal' ? 18 : 4 }, (_, i) => (
        <i key={i} style={{
          '--x': `${(i * 31 + 9) % 100}%`,
          '--y': `${(i * 19 + 14) % 72}%`,
          '--delay': `${-i * 2.7}s`,
          '--size': `${3 + i % 4}px`,
          '--orbit': `${12 + i * 5}vmin`,
        } as CSSProperties} />
      ))}
    </div>
  )
})

export function World({ tt }: { tt: number }) {
  const fraction = tt / MAX_TT
  const offset: CSSProperties = {
    transform: `translate3d(0,${fraction * spacing * (scenes.length - 1)}%,0)`,
  }
  return (
    <div className="backdrop" aria-hidden="true">
      <div className="world" style={offset}>
        {landscape}
      </div>
      <div className="sparks" style={{ transform: `translateY(${fraction * 16}%)` }}>
        {stars}
      </div>
      <Atmosphere key={realm(tt)} region={realm(tt)} />
      <div className="shade" />
    </div>
  )
}
