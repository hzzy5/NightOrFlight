import { useRef } from 'react'
import { Train } from './Train'
import { useScrollVariable } from './useScrollVariable'
import './scene.css'

const STARS: Array<[x: number, y: number, r: number]> = Array.from({ length: 170 }, (_, i) => [
  // Deterministic scatter, so the sky looks the same on every load
  ((Math.sin(i * 127.1) * 43758.5453) % 1) * 720 + 720,
  ((Math.sin(i * 311.7) * 24634.6345) % 1) * 260 + 260,
  i % 23 === 0 ? 1.5 : i % 5 === 0 ? 0.95 : 0.55,
])

/** How much of the scene's own height has been scrolled away (0 at the top, 1 when gone). */
const scrolledAway = (_: HTMLElement, rect: DOMRect) =>
  Math.min(1, Math.max(0, -rect.top / rect.height))

function Plane({ className }: { className: string }) {
  return (
    <div className={`plane ${className}`}>
      <span className="plane-trail plane-trail--one" />
      <span className="plane-trail plane-trail--two" />
      <div className="plane-body">
        <i className="plane-light plane-light--beacon" />
        <i className="plane-light plane-light--strobe" />
      </div>
    </div>
  )
}

/**
 * Decorative background: planes cross the sky while a night train passes below.
 * "full" is the home page hero, "sky" is the quieter version for the info pages.
 * Vehicles and landscape are pre-rendered 3D images; see assets/scene.
 */
export function SkyScene({ variant = 'full' }: { variant?: 'full' | 'sky' }) {
  const ref = useRef<HTMLDivElement | null>(null)
  useScrollVariable(ref, '--away', scrolledAway)

  return (
    <div ref={ref} className={`scene scene--${variant}`} aria-hidden="true">
      <div className="layer layer--stars">
        <svg className="scene-stars" viewBox="0 0 1440 520" preserveAspectRatio="xMidYMin slice">
          {STARS.map(([x, y, r], i) => (
            <circle key={i} cx={x} cy={y} r={r} className={i % 9 === 0 ? 'star star--twinkle' : 'star'} />
          ))}
        </svg>
        <div className="scene-orb" />
      </div>
      <div className="layer layer--sky">
        <Plane className="plane--far" />
        <div className="scene-clouds" />
        <Plane className="plane--near" />
      </div>

      {variant === 'full' && (
        <>
          <div className="layer layer--land">
            <div className="scene-land" />
          </div>
          <div className="scene-rail">
            <div className="rail-track" />
            <Train className="train--passing" />
          </div>
        </>
      )}
    </div>
  )
}
