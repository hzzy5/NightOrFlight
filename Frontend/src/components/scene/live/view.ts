/**
 * One pinhole camera for everything that is drawn live, matching the rendered coast image.
 * Image-plane units: 1 = half the width of the coast image, origin = horizon, y up.
 */
export const HALF_FOV_TAN = Math.tan((24 * Math.PI) / 180)
export const CAMERA_HEIGHT = 46
export const COAST_ASPECT = 620 / 2880
/** Height of the horizon above the bottom of the coast image, as a share of its height. */
export const HORIZON = 0.2905

export type Rgb = [number, number, number]

/** Small seeded generator, so every visitor gets the same procedural scene. */
export function seededRandom(seed: number): () => number {
  let state = seed
  return () => {
    state = (state + 0x6d2b79f5) | 0
    let t = Math.imul(state ^ (state >>> 15), 1 | state)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/**
 * Runs `draw` on every frame while `element` is visible. With reduced motion it stops after the
 * first real picture; `draw` returns false as long as it is still waiting for its data.
 */
export function animateWhileVisible(element: HTMLElement, draw: (seconds: number) => boolean): () => void {
  const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  let frame = 0
  let visible = false

  const tick = (now: number) => {
    const drawn = draw(now / 1000)
    frame = visible && !(still && drawn) ? requestAnimationFrame(tick) : 0
  }
  const observer = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting
    if (visible && !frame) frame = requestAnimationFrame(tick)
  })
  observer.observe(element)

  return () => {
    observer.disconnect()
    cancelAnimationFrame(frame)
    visible = false
  }
}
