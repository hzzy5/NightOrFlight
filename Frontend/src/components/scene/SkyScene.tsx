import { useEffect, useRef } from 'react'
import { Atmosphere, Birds, Clouds } from './live/LiveSky'
import { Ocean } from './live/Ocean'
import { DistantSky, NearPlane } from './Flight'
import { Trees } from './Trees'
import { Train } from './Train'
import { SCROLL_LINKED, useScrollVariable } from './useScrollVariable'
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

/**
 * Decorative background: planes cross the sky while a night train passes below.
 * "full" is the home page hero, "sky" is the quieter version for the info pages.
 * Vehicles and coast are pre-rendered 3D images; see assets/scene. Planes are drawn on a canvas,
 * see Flight.tsx; sky, clouds, sea, boats and birds are drawn live, see ./live.
 */
export function SkyScene({ variant = 'full' }: { variant?: 'full' | 'sky' }) {
  const ref = useRef<HTMLDivElement | null>(null)
  useScrollVariable(ref, '--away', scrolledAway, SCROLL_LINKED)

  // Out of sight everything stands still: whoever scrolls back finds the train where it was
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
            <circle key={i} cx={x} cy={y} r={r} />
          ))}
        </svg>
        <div className="scene-orb" />
      </div>
      <div className="layer layer--sky">
        <DistantSky opposite={variant === 'full'} />
        <Clouds />
        {variant === 'sky' && <NearPlane raised />}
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
            <NearPlane />
          </div>
          <div className="scene-rail">
            <Trees gap={17} metre={window.innerWidth <= 680 ? 11 : 16} />
            <div className="rail-track" />
            <Train className="train--passing" />
          </div>
        </>
      )}
    </div>
  )
}
