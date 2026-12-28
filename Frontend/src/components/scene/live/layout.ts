import { COAST_ASPECT, HORIZON } from './view'

export interface SceneLayout {
  width: number
  height: number
  /** Pixels from the top of the scene to the horizon */
  horizon: number
  /** Half the width of the coast image in pixels: one image-plane unit */
  unit: number
  /** Sun or moon in image-plane units, rounded so that small resizes reuse the same sky */
  sun: { x: number; y: number }
}

/** Reads the layout of the scene that `element` belongs to; ignores parallax offsets. */
export function measureScene(element: HTMLElement): SceneLayout | null {
  const scene = element.closest<HTMLElement>('.scene')
  const orb = scene?.querySelector<HTMLElement>('.scene-orb')
  if (!scene || !orb || !scene.clientWidth) return null
  const width = scene.clientWidth
  const height = scene.clientHeight
  const coast = scene.querySelector<HTMLElement>('.scene-land')
  // Info pages have no coast: assume the horizon just below the visible sky
  const unit = (coast?.offsetWidth ?? Math.max(width, 1300)) / 2
  const horizon = coast ? coast.offsetTop + 2 * unit * COAST_ASPECT * (1 - HORIZON) : height * 1.25
  const round = (value: number) => Math.round(value * 50) / 50
  return {
    width,
    height,
    horizon,
    unit,
    sun: {
      x: round((orb.offsetLeft + orb.offsetWidth / 2 - width / 2) / unit),
      y: Math.max(0.06, round((horizon - orb.offsetTop - orb.offsetHeight / 2) / unit)),
    },
  }
}

/** Reports the layout now and after every change of size, so no frame has to measure it. */
export function watchScene(element: HTMLElement, onChange: (scene: SceneLayout) => void): () => void {
  const scene = element.closest<HTMLElement>('.scene')
  if (!scene) return () => {}
  const observer = new ResizeObserver(() => {
    const layout = measureScene(element)
    if (layout) onChange(layout)
  })
  observer.observe(scene)
  return () => observer.disconnect()
}
