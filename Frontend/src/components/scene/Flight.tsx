import { useEffect, useRef } from 'react'
import { animateWhileVisible, seededRandom } from './live/view'
import { createLamp, createTrail, nearPlane, PLANE_ASPECT, planeSprite, PLANES } from './planes'

/** Seconds the large plane needs from one side of the window to the other */
const LAP = 34
/** The page opens with it already on its way */
const HEAD_START = 9
/** Seconds between two blinks of the lamps */
const BLINK = 1.5
/** Below this width the scene uses the small screen layout, as in scene.css */
const SMALL = 680

/** Like the CSS curve cubic-bezier(0.5, 0, 0.9, 0.62): the climb starts gently and gains pace. */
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

interface View {
  context: CanvasRenderingContext2D
  /** Size of the scene in CSS pixels, and device pixels for each of them */
  width: number
  height: number
  ratio: number
  /** Seconds the scene has been in view */
  clock: number
  still: boolean
}

type Draw = (view: View) => boolean

/** Pictures shared by all planes, painted on first use */
let effects: { trail: HTMLCanvasElement; beacon: HTMLCanvasElement; strobe: HTMLCanvasElement } | null = null

function getEffects() {
  effects ??= {
    trail: createTrail(),
    beacon: createLamp('255, 96, 80', '255, 59, 48'),
    strobe: createLamp('255, 255, 255', '225, 235, 255'),
  }
  return effects
}

/** How bright a lamp is: a short flash that dies away. */
function flash(seconds: number): number {
  const since = ((seconds % BLINK) + BLINK) % BLINK
  return since < 0.12 ? 1 : Math.max(0, 1 - (since - 0.12) / 0.16)
}

/**
 * Draws one plane with contrails and lamps. The context is already moved so that the upper left
 * corner of the picture is the origin; `scale` is what that movement adds to the size.
 */
function drawPlane(view: View, pass: number, size: number, scale: number, trail: { length: number; opacity: number }) {
  const { context, clock, ratio, still } = view
  const model = PLANES[pass % PLANES.length]
  // Asked for early, so that the next model is there when its pass begins
  planeSprite(PLANES[(pass + 1) % PLANES.length], 1)
  const sprite = planeSprite(model, size * scale * ratio)
  if (!sprite) return false

  const height = size * PLANE_ASPECT
  const { trail: vapour, beacon, strobe } = getEffects()
  const opacity = context.globalAlpha
  context.globalAlpha = opacity * trail.opacity
  for (const [x, y] of model.trails) {
    const [length, thickness] = [size * trail.length, size * 0.085]
    context.drawImage(vapour, x * size - length, y * height - thickness / 2, length, thickness)
  }
  context.globalAlpha = opacity
  context.drawImage(sprite, 0, 0, size, height)

  const lamps = [
    { picture: beacon, at: model.beacon, light: still ? 1 : flash(clock) },
    { picture: strobe, at: model.strobe, light: still ? 1 : flash(clock + 0.7) },
  ]
  context.globalCompositeOperation = 'lighter'
  for (const { picture, at, light } of lamps) {
    if (!light) continue
    const glow = size * 0.15
    context.globalAlpha = opacity * light
    context.drawImage(picture, at[0] * size - glow / 2, at[1] * height - glow / 2, glow, glow)
  }
  context.globalCompositeOperation = 'source-over'
  context.globalAlpha = opacity
  return true
}

/** The large plane: comes in small above the bridge, grows and climbs past the skyline. */
function drawNear(view: View, raised: boolean): boolean {
  const { context, width, height, still } = view
  const time = view.clock + HEAD_START
  const progress = still ? 0.68 : (time % LAP) / LAP
  const climb = still ? 0.72 : ease(progress)
  const size = width <= SMALL ? 180 : 330
  const scale = 0.3 + 0.7 * climb
  const pivot = size * PLANE_ASPECT * 0.6
  const x = -230 + progress * (width + 290) + size / 2
  const y = height * (0.58 - 0.28 * climb - (raised ? 0.16 : 0)) + pivot

  context.save()
  context.translate(x, y)
  context.rotate(((2 - 8 * climb) * Math.PI) / 180)
  context.scale(scale, scale)
  context.translate(-size / 2, -pivot)
  // The contrail dissolves before the next pass begins
  const drawn = drawPlane(view, still ? 0 : Math.floor(time / LAP), size, scale, {
    length: 3,
    opacity: Math.min(0.85, Math.max(0, (0.97 - progress) * 4)),
  })
  context.restore()
  nearPlane.x = x
  nearPlane.width = drawn ? size * scale : 0
  return drawn
}

interface Route {
  size: number
  /** Seconds for one crossing, and how far into the first one the page opens */
  lap: number
  start: number
  /** Pixels from the top at the left edge, and degrees the path is tilted */
  top: number
  tilt: number
  opacity: number
  leftwards?: boolean
  /** Which model comes first */
  first: number
}

/** Small planes fly along their own tilted axis, so contrail and flight path always line up. */
function drawDistant(view: View, route: Route): boolean {
  const { context, width, still, clock } = view
  const { size, lap, start, top, tilt, opacity, leftwards, first } = route
  const time = clock + start
  const progress = still ? (leftwards ? 0.8 : 0.66) : (time % lap) / lap
  const from = -1.1 * size
  const to = width + 4.5 * size
  const along = leftwards ? to + (from - to) * progress : from + (to - from) * progress
  const half = (size * PLANE_ASPECT) / 2

  context.save()
  context.globalAlpha = opacity
  context.translate(0, top + half)
  context.rotate((tilt * Math.PI) / 180)
  context.translate(along + (leftwards ? size : 0), -half)
  if (leftwards) context.scale(-1, 1)
  const drawn = drawPlane(view, first + (still ? 0 : Math.floor(time / lap)), size, 1, { length: 4.5, opacity: 1 })
  context.restore()
  return drawn
}

/** The brightest stars, as shares of the scene; they are the only ones that twinkle. */
const TWINKLING = (() => {
  const random = seededRandom(11)
  return Array.from({ length: 26 }, () => ({
    x: random(),
    y: 0.02 + 0.44 * random() ** 1.4,
    size: 0.7 + 0.9 * random(),
    pace: 0.7 + 1.1 * random(),
    phase: 6.28 * random(),
  }))
})()

function drawStars({ context, width, height, clock }: View, moon: { x: number; y: number; radius: number }) {
  context.fillStyle = '#e4ebff'
  for (const { x, y, size, pace, phase } of TWINKLING) {
    if (Math.hypot(x * width - moon.x, y * height - moon.y) < moon.radius + 6) continue
    context.globalAlpha = 0.55 + 0.4 * Math.sin(clock * pace + phase)
    context.beginPath()
    context.arc(x * width, y * height, size, 0, 2 * Math.PI)
    context.fill()
  }
  context.globalAlpha = 1
}

/** Seconds between two shooting stars, and how long one glows */
const METEOR_GAP = 17
const METEOR_TIME = 1.1

/** Now and then a shooting star, each time in another place. */
function drawMeteor({ context, width, height, clock }: View) {
  const turn = Math.floor(clock / METEOR_GAP)
  const random = seededRandom(turn + 5)
  const progress = (clock - turn * METEOR_GAP - 3 - random() * (METEOR_GAP - 5)) / METEOR_TIME
  if (progress <= 0 || progress >= 1) return
  const leftwards = random() < 0.5
  const angle = 0.3 + 0.35 * random()
  const distance = Math.min(width * 0.3, 380)
  const length = distance * 0.42 * Math.sin(Math.PI * progress)
  context.save()
  context.translate(width * (0.25 + 0.5 * random()), height * (0.03 + 0.14 * random()))
  if (leftwards) context.scale(-1, 1)
  context.rotate(angle)
  context.translate(distance * progress, 0)
  const light = context.createLinearGradient(-length, 0, 0, 0)
  light.addColorStop(0, 'rgba(190, 210, 255, 0)')
  light.addColorStop(1, 'rgba(255, 255, 255, 1)')
  context.globalAlpha = Math.sin(Math.PI * progress) ** 0.7
  context.fillStyle = light
  context.beginPath()
  context.moveTo(-length, 0)
  context.lineTo(0, -1.1)
  context.arc(0, 0, 1.1, -Math.PI / 2, Math.PI / 2)
  context.fill()
  context.restore()
}

/**
 * Runs `draw` on a canvas over the upper part of the scene. The planes are drawn instead of being
 * page elements on purpose: Safari drops the pictures of moving elements while the page scrolls.
 */
function useFlight(draw: Draw) {
  const ref = useRef<HTMLCanvasElement | null>(null)

  useEffect(() => {
    const canvas = ref.current
    const context = canvas?.getContext('2d')
    const scene = canvas?.closest<HTMLElement>('.scene')
    if (!canvas || !context || !scene) return
    const view: View = {
      context,
      width: 0,
      height: 0,
      ratio: Math.min(2, window.devicePixelRatio),
      clock: 0,
      still: window.matchMedia('(prefers-reduced-motion: reduce)').matches,
    }
    let last = -1

    const paint = () => {
      const { width, ratio } = view
      context.setTransform(ratio, 0, 0, ratio, 0, 0)
      context.clearRect(0, 0, width, canvas.clientHeight)
      const drawn = draw(view)
      if (drawn) canvas.dataset.ready = 'true'
      return drawn
    }
    const observer = new ResizeObserver(() => {
      view.width = scene.clientWidth
      view.height = scene.clientHeight
      canvas.width = Math.round(canvas.clientWidth * view.ratio)
      canvas.height = Math.round(canvas.clientHeight * view.ratio)
      // A new size empties the canvas: fill it again before anyone sees that
      paint()
    })
    observer.observe(scene)

    const stop = animateWhileVisible(scene, (now) => {
      if (!view.width) return false
      // Out of sight the clock rests, so whoever scrolls back finds the planes where they were
      if (last >= 0) view.clock += Math.min(0.1, Math.max(0, now - last))
      last = now
      return paint()
    })
    return () => {
      stop()
      observer.disconnect()
    }
  }, [draw])

  return ref
}

const drawFull: Draw = (view) => drawNear(view, false)
const drawRaised: Draw = (view) => drawNear(view, true)

/** The large plane in front of the skyline; `raised` flies higher, for pages without one. */
export function NearPlane({ raised = false }: { raised?: boolean }) {
  const ref = useFlight(raised ? drawRaised : drawFull)
  return <canvas ref={ref} className="live-canvas live-canvas--flight" />
}

const drawSky = (view: View, opposite: boolean): boolean => {
  const { width, height, still } = view
  const small = width <= SMALL
  const moon = small
    ? { x: width - 43, y: 101, radius: 23 }
    : { x: width * 0.9 - 46, y: 162, radius: 46 }
  drawStars(view, moon)
  if (!still) drawMeteor(view)
  // All of them are drawn, even while the picture of one is still loading
  return routes(small, height, opposite)
    .map((route) => drawDistant(view, route))
    .every(Boolean)
}

/** Distant air traffic in both directions; the smaller a plane, the farther away and slower it is. */
function routes(small: boolean, height: number, full: boolean): Route[] {
  if (small) {
    const high = { size: 52, lap: 34, start: 30, top: 84, tilt: -2, opacity: 0.85, first: 1 }
    const back = { size: 40, lap: 41, start: 12, top: height * 0.47, tilt: 1, opacity: 0.75, leftwards: true, first: 3 }
    const far = { size: 28, lap: 58, start: 40, top: height * 0.42, tilt: -1, opacity: 0.6, first: 0 }
    return full ? [far, back, high] : [high]
  }
  const high = { size: 84, lap: 58, start: 30, top: 128, tilt: -2, opacity: 0.85, first: 1 }
  const upper = { size: 50, lap: 88, start: 24, top: 96, tilt: 1.5, opacity: 0.7, leftwards: true, first: 3 }
  if (!full) return [upper, high]
  return [
    { size: 34, lap: 120, start: 30, top: height * 0.41, tilt: -0.6, opacity: 0.55, first: 0 },
    { size: 42, lap: 98, start: 78, top: height * 0.53, tilt: -1.5, opacity: 0.65, first: 3 },
    upper,
    { size: 62, lap: 74, start: 21, top: height * 0.47, tilt: 1, opacity: 0.75, leftwards: true, first: 2 },
    { size: 104, lap: 52, start: 13, top: height * 0.36, tilt: 2, opacity: 0.9, leftwards: true, first: 0 },
    high,
  ]
}
const drawFullSky: Draw = (view) => drawSky(view, true)
const drawQuietSky: Draw = (view) => drawSky(view, false)

/** Everything small in the sky: distant planes, twinkling and shooting stars. */
export function DistantSky({ opposite }: { opposite: boolean }) {
  const ref = useFlight(opposite ? drawFullSky : drawQuietSky)
  return <canvas ref={ref} className="live-canvas live-canvas--flight" />
}
