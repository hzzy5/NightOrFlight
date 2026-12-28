import { seededRandom } from './view'

const GRAVITY = 9.81

/**
 * Ocean surface after Tessendorf: a random wave spectrum that is moved on in time and turned into
 * heights and slopes with an inverse fast Fourier transform. The result repeats every `size` metres.
 */
export class FftOcean {
  readonly n: number
  readonly size: number
  /** height, slope x, slope y, crest foam per grid point */
  readonly surface: Float32Array
  private readonly initial: Float32Array
  private readonly omega: Float32Array
  private readonly waveX: Float32Array
  private readonly waveY: Float32Array
  private readonly heightRe: Float32Array
  private readonly heightIm: Float32Array
  private readonly slopeRe: Float32Array
  private readonly slopeIm: Float32Array
  private readonly cos: Float32Array
  private readonly sin: Float32Array
  private readonly reversed: Uint16Array

  /** `n` must be a power of two; `waveHeight` is the typical crest height in metres. */
  constructor(n: number, size: number, waveHeight: number, seed: number) {
    this.n = n
    this.size = size
    const count = n * n
    this.surface = new Float32Array(count * 4)
    this.initial = new Float32Array(count * 2)
    this.omega = new Float32Array(count)
    this.waveX = new Float32Array(count)
    this.waveY = new Float32Array(count)
    this.heightRe = new Float32Array(count)
    this.heightIm = new Float32Array(count)
    this.slopeRe = new Float32Array(count)
    this.slopeIm = new Float32Array(count)
    this.cos = Float32Array.from({ length: n / 2 }, (_, i) => Math.cos((2 * Math.PI * i) / n))
    this.sin = Float32Array.from({ length: n / 2 }, (_, i) => Math.sin((2 * Math.PI * i) / n))
    const bits = Math.log2(n)
    this.reversed = Uint16Array.from({ length: n }, (_, i) => {
      let r = 0
      for (let b = 0; b < bits; b++) r |= ((i >> b) & 1) << (bits - 1 - b)
      return r
    })
    this.buildSpectrum(waveHeight, seededRandom(seed))
  }

  private buildSpectrum(waveHeight: number, random: () => number) {
    const { n, size } = this
    const gauss = () => Math.sqrt(-2 * Math.log(1 - random())) * Math.cos(2 * Math.PI * random())
    // Long swell rolling towards the beach at an angle, plus wind waves on top
    const swell = { x: 0.42, y: 0.907, k: (2 * Math.PI) / 105 }
    const wind = 11
    let energy = 0
    for (let row = 0; row < n; row++) {
      for (let column = 0; column < n; column++) {
        const i = row * n + column
        const kx = ((column < n / 2 ? column : column - n) * 2 * Math.PI) / size
        const ky = ((row < n / 2 ? row : row - n) * 2 * Math.PI) / size
        const k = Math.hypot(kx, ky)
        this.waveX[i] = kx
        this.waveY[i] = ky
        if (k === 0) continue
        this.omega[i] = Math.sqrt(GRAVITY * k)
        const along = (kx * swell.x + ky * swell.y) / k
        const longest = (wind * wind) / GRAVITY
        const phillips = (Math.exp(-1 / (k * longest) ** 2) / k ** 4) * along ** 2 * (along < 0 ? 0.08 : 1)
        const swellPeak = Math.exp(-(((k - swell.k) / 0.016) ** 2)) * Math.max(0, along) ** 14 * 9e5
        const amplitude = Math.sqrt(phillips + swellPeak)
        this.initial[2 * i] = gauss() * amplitude
        this.initial[2 * i + 1] = gauss() * amplitude
        energy += this.initial[2 * i] ** 2 + this.initial[2 * i + 1] ** 2
      }
    }
    // h(k) and its mirrored partner add up, so the variance of the surface is twice the energy
    const scale = waveHeight / 2 / Math.sqrt(2 * energy)
    for (let i = 0; i < this.initial.length; i++) this.initial[i] *= scale
  }

  /** In-place inverse FFT along rows or columns. */
  private transform(re: Float32Array, im: Float32Array, start: number, stride: number) {
    const { n, cos, sin, reversed } = this
    for (let i = 0; i < n; i++) {
      const j = reversed[i]
      if (j <= i) continue
      const a = start + i * stride
      const b = start + j * stride
      const r = re[a]
      const m = im[a]
      re[a] = re[b]
      im[a] = im[b]
      re[b] = r
      im[b] = m
    }
    for (let half = 1; half < n; half *= 2) {
      const step = n / (2 * half)
      for (let block = 0; block < n; block += 2 * half) {
        for (let k = 0; k < half; k++) {
          const c = cos[k * step]
          const s = sin[k * step]
          const a = start + (block + k) * stride
          const b = a + half * stride
          const r = re[b] * c - im[b] * s
          const m = re[b] * s + im[b] * c
          re[b] = re[a] - r
          im[b] = im[a] - m
          re[a] += r
          im[a] += m
        }
      }
    }
  }

  update(time: number) {
    const { n, initial, heightRe, heightIm, slopeRe, slopeIm, surface } = this
    for (let row = 0; row < n; row++) {
      for (let column = 0; column < n; column++) {
        const i = row * n + column
        const j = ((n - row) % n) * n + ((n - column) % n)
        const c = Math.cos(this.omega[i] * time)
        const s = -Math.sin(this.omega[i] * time)
        // h(k,t) = h0(k) e^(-iwt) + conj(h0(-k)) e^(iwt)
        const re = initial[2 * i] * c - initial[2 * i + 1] * s + initial[2 * j] * c - initial[2 * j + 1] * s
        const im = initial[2 * i] * s + initial[2 * i + 1] * c - initial[2 * j] * s - initial[2 * j + 1] * c
        const kx = this.waveX[i]
        const ky = this.waveY[i]
        heightRe[i] = re
        heightIm[i] = im
        // Both slopes are real, so they fit into one complex transform: (i kx h) + i (i ky h)
        slopeRe[i] = -kx * im - ky * re
        slopeIm[i] = kx * re - ky * im
      }
    }
    for (const [re, im] of [
      [heightRe, heightIm],
      [slopeRe, slopeIm],
    ]) {
      for (let i = 0; i < n; i++) this.transform(re, im, i * n, 1)
      for (let i = 0; i < n; i++) this.transform(re, im, i, n)
    }
    for (let i = 0; i < n * n; i++) {
      const steep = Math.hypot(slopeRe[i], slopeIm[i])
      surface[4 * i] = heightRe[i]
      surface[4 * i + 1] = slopeRe[i]
      surface[4 * i + 2] = slopeIm[i]
      surface[4 * i + 3] = Math.max(0, heightRe[i]) * steep
    }
  }
}
