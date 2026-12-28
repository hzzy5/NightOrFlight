import { useEffect, useRef, useState } from 'react'
import { Atmosphere, Birds, Clouds } from './live/LiveSky'
import { Ocean } from './live/Ocean'
import { NearPlane } from './NearPlane'
import { Palms } from './Palms'
import { PlaneBody } from './PlaneBody'
import { PLANES } from './planes'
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

/** Every new pass brings the next model; it changes while the plane is out of view. */
function Plane({ className, first = 0 }: { className: string; first?: number }) {
  const [pass, setPass] = useState(first)
  return (
    <div
      className={`plane ${className} plane--${PLANES[pass % PLANES.length]}`}
      onAnimationIteration={(event) => {
        if (event.target === event.currentTarget) setPass((current) => current + 1)
      }}
    >
      <PlaneBody next={pass + 1} />
    </div>
  )
}

/**
 * Decorative background: planes cross the sky while a night train passes below.
 * "full" is the home page hero, "sky" is the quieter version for the info pages.
 * Vehicles and coast are pre-rendered 3D images; see assets/scene. Sky, clouds, sea, boats and
 * birds are drawn live; see ./live.
 */
export function SkyScene({ variant = 'full' }: { variant?: 'full' | 'sky' }) {
  const ref = useRef<HTMLDivElement | null>(null)
  useScrollVariable(ref, '--away', scrolledAway)

  // Out of sight everything stands still: whoever scrolls back finds the planes where they were
  useEffect(() => {
    const scene = ref.current
    if (!scene) return
    const observer = new IntersectionObserver(([entry]) => {
      scene.toggleAttribute('data-resting', !entry.isIntersecting)
    })
    observer.observe(scene)
    return () => observer.disconnect()
  }, [])

  return (
    <div ref={ref} className={`scene scene--${variant}`} aria-hidden="true">
      <Atmosphere />
      <div className="layer layer--stars">
        <svg className="scene-stars" viewBox="0 0 1440 520" preserveAspectRatio="xMidYMin slice">
          {STARS.map(([x, y, r], i) => (
            <circle key={i} cx={x} cy={y} r={r} className={i % 9 === 0 ? 'star star--twinkle' : 'star'} />
          ))}
        </svg>
        <div className="scene-orb" />
      </div>
      <div className="layer layer--sky">
        <Plane className="plane--far" first={1} />
        <Plane className="plane--opposite" first={2} />
        <Clouds />
        {variant === 'sky' && <NearPlane variant="sky" />}
      </div>

      {variant === 'full' && (
        <>
          <div className="layer layer--land">
            <Ocean>
              <div className="scene-land" />
            </Ocean>
            <Birds />
          </div>
          <div className="layer layer--air">
            <NearPlane variant="full" />
          </div>
          <div className="scene-rail">
            <Palms gap={17} />
            <div className="rail-track" />
            <Train className="train--passing" />
          </div>
        </>
      )}
    </div>
  )
}
