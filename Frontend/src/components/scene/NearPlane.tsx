import { useEffect, useRef, useState } from 'react'
import { PlaneBody } from './PlaneBody'
import { animateWhileVisible } from './live/view'
import { PLANES } from './planes'

/** Seconds from one side of the window to the other */
const LAP = 34
/** The page opens with the plane already on its way */
const HEAD_START = 9

/** CSS cubic-bezier(0.5, 0, 0.9, 0.62): the climb starts gently and gains pace. */
function ease(progress: number): number {
  let low = 0
  let high = 1
  let t = progress
  for (let i = 0; i < 18; i++) {
    const u = 1 - t
    const x = 3 * u * u * t * 0.5 + 3 * u * t * t * 0.9 + t ** 3
    if (x < progress) low = t
    else high = t
    t = (low + high) / 2
  }
  return 3 * (1 - t) * t * t * 0.62 + t ** 3
}

/**
 * The large plane: comes in small above the bridge, grows and climbs past the skyline.
 *
 * It is moved by script on purpose. With CSS keyframes Safari judges by the resting place of the
 * element, which is the upper left corner, and drops the picture once that has been scrolled away.
 */
export function NearPlane({ variant }: { variant: 'full' | 'sky' }) {
  const ref = useRef<HTMLDivElement | null>(null)
  const [pass, setPass] = useState(0)

  useEffect(() => {
    const plane = ref.current
    const scene = plane?.closest<HTMLElement>('.scene')
    if (!plane || !scene) return
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    let width = 0
    let height = 0
    let clock = HEAD_START
    let last = -1

    const observer = new ResizeObserver(() => {
      width = scene.clientWidth
      height = scene.clientHeight
    })
    observer.observe(scene)

    const stop = animateWhileVisible(scene, (now) => {
      if (!width) return false
      // Out of sight the clock rests, so whoever scrolls back finds the plane where it was
      if (last >= 0) clock += Math.min(0.1, now - last)
      last = now
      if (clock >= LAP) {
        clock -= LAP
        setPass((current) => current + 1)
      }
      const progress = still ? 0.68 : clock / LAP
      const climb = still ? 0.72 : ease(progress)
      const x = -230 + progress * (width + 290)
      const y = height * (0.58 - 0.28 * climb - (variant === 'sky' ? 0.16 : 0))
      plane.style.visibility = 'visible'
      plane.style.transform = `translate3d(${x.toFixed(2)}px, ${y.toFixed(2)}px, 0) rotate(${(2 - 8 * climb).toFixed(3)}deg) scale(${(0.3 + 0.7 * climb).toFixed(4)})`
      // The contrail dissolves before the next pass begins
      plane.style.setProperty('--contrail', Math.min(0.75, Math.max(0, (0.97 - progress) * 4)).toFixed(3))
      return true
    })
    return () => {
      stop()
      observer.disconnect()
    }
  }, [variant])

  return (
    <div ref={ref} className={`plane plane--near plane--${PLANES[pass % PLANES.length]}`} style={{ visibility: 'hidden' }}>
      <PlaneBody next={pass + 1} />
    </div>
  )
}
