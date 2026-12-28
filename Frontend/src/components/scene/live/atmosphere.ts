import type { SceneLayout } from './layout'
import { HALF_FOV_TAN, seededRandom, type Rgb } from './view'

/**
 * The sky as light scattered in the atmosphere (Rayleigh for air, Mie for haze, ozone absorption),
 * integrated along each view ray. Computed once per theme into a small table that the sky, the
 * clouds and the water reflections share.
 */
export const SKY_WIDTH = 96
export const SKY_HEIGHT = 64
/** The table covers these image-plane coordinates: x from -X..X, y from 0..Y. */
export const SKY_X = 1.6
export const SKY_Y = 1.5

export interface Sky {
  /** Graded display colours, RGBA, bottom row first */
  data: Float32Array
}

const EARTH = 6360e3
const TOP = 6420e3
const RAYLEIGH: Rgb = [5.8e-6, 13.5e-6, 33.1e-6]
const OZONE: Rgb = [0.65e-6, 1.88e-6, 0.085e-6]
const MIE = 5e-6
const G = 0.78

/** Distance from (0, height) to the top of the atmosphere along a ray with vertical part dz. */
function exitDistance(radius: number, dz: number): number {
  const b = radius * dz
  return -b + Math.sqrt(b * b - radius * radius + TOP * TOP)
}

function scatter(dir: Rgb, sun: Rgb): Rgb {
  const steps = 20
  const origin = EARTH + 60
  const ds = exitDistance(origin, Math.max(dir[2], 0.004)) / steps
  const mu = dir[0] * sun[0] + dir[1] * sun[1] + dir[2] * sun[2]
  const phaseR = 0.0597 * (1 + mu * mu)
  const phaseM = (0.1194 * (1 - G * G) * (1 + mu * mu)) / ((2 + G * G) * (1 + G * G - 2 * G * mu) ** 1.5)
  let depthR = 0
  let depthM = 0
  const sum: Rgb = [0, 0, 0]

  for (let i = 0; i < steps; i++) {
    const t = (i + 0.5) * ds
    const p: Rgb = [dir[0] * t, dir[1] * t, origin + Math.max(dir[2], 0.004) * t]
    const radius = Math.hypot(...p)
    const height = radius - EARTH
    const densityR = Math.exp(-height / 8000) * ds
    const densityM = Math.exp(-height / 1200) * ds
    depthR += densityR
    depthM += densityM

    // Light arriving at this point from the sun
    const sunUp = (p[0] * sun[0] + p[1] * sun[1] + p[2] * sun[2]) / radius
    const sunStep = exitDistance(radius, sunUp) / 6
    let sunR = 0
    let sunM = 0
    for (let j = 0; j < 6; j++) {
      const s = (j + 0.5) * sunStep
      const h = Math.hypot(p[0] + sun[0] * s, p[1] + sun[1] * s, p[2] + sun[2] * s) - EARTH
      sunR += Math.exp(-h / 8000) * sunStep
      sunM += Math.exp(-h / 1200) * sunStep
    }
    for (let c = 0; c < 3; c++) {
      const tau = (RAYLEIGH[c] + OZONE[c]) * (depthR + sunR) + MIE * 1.1 * (depthM + sunM)
      const light = Math.exp(-tau)
      // The second summand stands in for light that was scattered more than once
      sum[c] += (densityR * RAYLEIGH[c] * (phaseR + 0.02) + densityM * MIE * (phaseM + 0.015)) * light
    }
  }
  return sum
}

const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)))
  return t * t * (3 - 2 * t)
}

/** Filmic curve plus split toning: cool shadows, warm lights by day; blue to violet by night. */
function grade(color: Rgb, night: boolean, x: number, y: number): Rgb {
  const exposure = night ? 1.15 : 8.2
  const film = color.map((v) => {
    const e = v * exposure
    return ((e * (2.51 * e + 0.03)) / (e * (2.43 * e + 0.59) + 0.14)) ** (1 / 2.2)
  }) as Rgb
  if (!night) {
    const warm = Math.exp(-y * 9) * 0.03
    return [Math.min(1, film[0] * 1.0 + warm), Math.min(1, film[1] * 1.0 + warm * 0.55), Math.min(1, film[2] * 1.06)]
  }
  // City lights scattered in the haze above the skyline
  const glow = Math.exp(-y * 5.5) * smooth(-0.75, 0.45, x)
  return [
    film[0] * 0.55 + 0.018 + glow * 0.2,
    film[1] * 0.66 + 0.035 + glow * 0.085,
    Math.min(1, film[2] * 0.95 + 0.085 + glow * 0.17),
  ]
}

/** Direction from the camera through a point on the image plane. */
export function toDirection(x: number, y: number): Rgb {
  const length = Math.hypot(x * HALF_FOV_TAN, 1, y * HALF_FOV_TAN)
  return [(x * HALF_FOV_TAN) / length, 1 / length, (y * HALF_FOV_TAN) / length]
}

export function computeSky(sunX: number, sunY: number, night: boolean): Sky {
  const sunDirection = toDirection(sunX, sunY)
  const data = new Float32Array(SKY_WIDTH * SKY_HEIGHT * 4)
  for (let row = 0; row < SKY_HEIGHT; row++) {
    // Rows are denser towards the horizon, where the colour changes fastest
    const y = (row / (SKY_HEIGHT - 1)) ** 2 * SKY_Y
    for (let column = 0; column < SKY_WIDTH; column++) {
      const x = ((column + 0.5) / SKY_WIDTH) * 2 * SKY_X - SKY_X
      const color = grade(scatter(toDirection(x, y), sunDirection), night, x, y)
      data.set([...color, 1], (row * SKY_WIDTH + column) * 4)
    }
  }
  return { data }
}

/** Turns the table into a picture; a little noise hides the steps between the colours. */
export function paintSky(sky: Float32Array, scene: SceneLayout, width: number, height: number): Uint8ClampedArray {
  const image = new Uint8ClampedArray(width * height * 4)
  const random = seededRandom(3)
  for (let row = 0; row < height; row++) {
    const y = Math.max(0, (scene.horizon - ((row + 0.5) / height) * scene.height) / scene.unit)
    const v = Math.sqrt(Math.min(1, y / SKY_Y)) * (SKY_HEIGHT - 1)
    const r0 = Math.min(SKY_HEIGHT - 2, Math.floor(v))
    for (let column = 0; column < width; column++) {
      const x = (((column + 0.5) / width) * scene.width - scene.width / 2) / scene.unit
      const u = Math.min(SKY_WIDTH - 1.001, Math.max(0, ((x / SKY_X) * 0.5 + 0.5) * SKY_WIDTH - 0.5))
      const c0 = Math.floor(u)
      const dither = random() - 0.5
      const target = (row * width + column) * 4
      const source = (r0 * SKY_WIDTH + c0) * 4
      const above = source + SKY_WIDTH * 4
      for (let c = 0; c < 3; c++) {
        const low = sky[source + c] + (sky[source + 4 + c] - sky[source + c]) * (u - c0)
        const high = sky[above + c] + (sky[above + 4 + c] - sky[above + c]) * (u - c0)
        image[target + c] = 255 * (low + (high - low) * (v - r0)) + dither
      }
      image[target + 3] = 255
    }
  }
  return image
}

export const SKY_GLSL = `
uniform sampler2D uSky;
vec3 skyColor(vec2 p) {
  vec2 size = vec2(${SKY_WIDTH}.0, ${SKY_HEIGHT}.0);
  float row = sqrt(clamp(p.y / ${SKY_Y.toFixed(2)}, 0.0, 1.0)) * (size.y - 1.0) + 0.5;
  return texture(uSky, vec2(clamp(p.x / ${SKY_X.toFixed(2)}, -0.98, 0.98) * 0.5 + 0.5, row / size.y)).rgb;
}
`
