import { seededRandom } from './view'

export const NOISE_SIZE = 64
const SIZE = NOISE_SIZE

/** Tiling 3D noise. r: inverted cell noise mixed with soft noise (billows), g: finer cells. */
export function createNoise(): { data: Uint8Array } {
  const random = seededRandom(71)
  const cells = (count: number) => Array.from({ length: count ** 3 * 3 }, random)
  const grids = [4, 8, 16].map((count) => ({ count, points: cells(count), values: cells(count) }))

  const cellNoise = (level: number, x: number, y: number, z: number) => {
    const { count, points } = grids[level]
    const [px, py, pz] = [x * count, y * count, z * count]
    const [ix, iy, iz] = [Math.floor(px), Math.floor(py), Math.floor(pz)]
    let nearest = 9
    for (let dz = -1; dz <= 1; dz++)
      for (let dy = -1; dy <= 1; dy++)
        for (let dx = -1; dx <= 1; dx++) {
          const wrap = (v: number) => (v + count) % count
          const i = 3 * ((wrap(iz + dz) * count + wrap(iy + dy)) * count + wrap(ix + dx))
          const ex = ix + dx + points[i] - px
          const ey = iy + dy + points[i + 1] - py
          const ez = iz + dz + points[i + 2] - pz
          nearest = Math.min(nearest, ex * ex + ey * ey + ez * ez)
        }
    return 1 - Math.min(1, Math.sqrt(nearest))
  }

  const softNoise = (level: number, x: number, y: number, z: number) => {
    const { count, values } = grids[level]
    const base = [x, y, z].map((v) => Math.floor(v * count))
    const part = [x, y, z].map((v, axis) => {
      const u = v * count - base[axis]
      return u * u * (3 - 2 * u)
    })
    let sum = 0
    for (let corner = 0; corner < 8; corner++) {
      const bit = [corner & 1, (corner >> 1) & 1, corner >> 2]
      const at = bit.map((b, axis) => (base[axis] + b) % count)
      const weight = bit.reduce((w, b, axis) => w * (b ? part[axis] : 1 - part[axis]), 1)
      sum += weight * values[3 * ((at[2] * count + at[1]) * count + at[0])]
    }
    return sum
  }

  const data = new Uint8Array(SIZE ** 3 * 4)
  let i = 0
  for (let z = 0; z < SIZE; z++)
    for (let y = 0; y < SIZE; y++)
      for (let x = 0; x < SIZE; x++) {
        const [u, v, w] = [x / SIZE, y / SIZE, z / SIZE]
        const soft = softNoise(0, u, v, w) * 0.6 + softNoise(1, u, v, w) * 0.28 + softNoise(2, u, v, w) * 0.12
        const billow = cellNoise(0, u, v, w) * 0.65 + cellNoise(1, u, v, w) * 0.35
        const fine = cellNoise(1, u, v, w) * 0.5 + cellNoise(2, u, v, w) * 0.5
        data[i++] = 255 * Math.min(1, soft * 0.55 + billow * 0.62)
        data[i++] = 255 * Math.min(1, fine * 1.25)
        data[i++] = 0
        data[i++] = 255
      }
  return { data }
}
