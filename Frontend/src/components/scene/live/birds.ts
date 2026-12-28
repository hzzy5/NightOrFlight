import { seededRandom } from './view'

interface Bird {
  x: number
  y: number
  vx: number
  vy: number
  size: number
  phase: number
  crow: boolean
}

/** Procedural flocks (separation, alignment, cohesion): gulls over the bay, a few crows lower down. */
export class Flock {
  private readonly birds: Bird[]
  private last = 0
  private width: number
  private height: number

  constructor(width: number, height: number) {
    this.width = width
    this.height = height
    const random = seededRandom(9)
    this.birds = Array.from({ length: width < 700 ? 16 : 30 }, (_, i) => {
      const crow = i % 4 === 3
      return {
        x: random() * width * 0.5,
        y: height * (crow ? 0.60 : 0.42) + random() * 50,
        vx: 30 + random() * 20,
        vy: random() * 10 - 5,
        size: crow ? 7 + random() * 3 : 4.5 + random() * 3.5,
        phase: random() * 7,
        crow,
      }
    })
  }

  resize(width: number, height: number) {
    this.width = width
    this.height = height
  }

  private steer(time: number, delta: number) {
    const { width, height } = this
    for (const bird of this.birds) {
      let ax = 0
      let ay = 0
      let count = 0
      let [mx, my, mvx, mvy] = [0, 0, 0, 0]
      for (const other of this.birds) {
        if (other === bird || other.crow !== bird.crow) continue
        const dx = other.x - bird.x
        const dy = other.y - bird.y
        const distance = Math.hypot(dx, dy)
        if (distance > 170) continue
        count++
        mx += other.x
        my += other.y
        mvx += other.vx
        mvy += other.vy
        if (distance < 30 && distance > 0) {
          ax -= (dx / distance) * (30 - distance) * 2.2
          ay -= (dy / distance) * (30 - distance) * 2.2
        }
      }
      if (count) {
        ax += (mx / count - bird.x) * 0.10 + (mvx / count - bird.vx) * 0.5
        ay += (my / count - bird.y) * 0.10 + (mvy / count - bird.vy) * 0.5
      }
      // Each flock circles around its own slowly wandering point
      const turn = time * (bird.crow ? 0.11 : 0.075) + (bird.crow ? 2 : 0)
      ax += (width * (0.5 + 0.44 * Math.cos(turn)) - bird.x) * 0.045
      ay += (height * ((bird.crow ? 0.62 : 0.47) + 0.09 * Math.sin(turn * 2.3)) - bird.y) * 0.16

      bird.vx += ax * delta
      bird.vy += ay * delta
      const speed = Math.hypot(bird.vx, bird.vy)
      const wanted = Math.min(78, Math.max(34, speed))
      bird.vx *= wanted / speed
      bird.vy *= (wanted / speed) * 0.985
      bird.x += bird.vx * delta
      bird.y += bird.vy * delta
    }
  }

  draw(context: CanvasRenderingContext2D, time: number, night: boolean) {
    const delta = Math.min(0.05, time - this.last)
    this.last = time
    this.steer(time, delta)
    context.lineCap = 'round'
    context.lineJoin = 'round'
    for (const bird of this.birds) {
      const { size: s } = bird
      // Flap in bursts, glide in between; climbing birds flap harder
      const effort = Math.min(1, Math.max(0.12, Math.sin(time * 0.7 + bird.phase) + 0.3 - bird.vy * 0.02))
      const wing = Math.sin(time * (bird.crow ? 8.5 : 10) + bird.phase * 3) * effort
      const direction = bird.vx < 0 ? -1 : 1
      context.save()
      context.translate(bird.x, bird.y)
      context.rotate(Math.max(-0.5, Math.min(0.5, bird.vy / Math.abs(bird.vx || 1))) * direction)
      context.scale(direction, 1)
      const body = bird.crow ? (night ? '#050811' : '#15171c') : night ? '#8fa3cc' : '#f8fafc'
      const tip = bird.crow ? body : night ? '#3d4c74' : '#59636f'

      context.fillStyle = body
      context.beginPath()
      context.ellipse(0, 0, s * 0.62, s * 0.17, 0, 0, Math.PI * 2)
      context.moveTo(-s * 0.5, 0)
      context.lineTo(-s * 0.98, -s * 0.13)
      context.lineTo(-s * 0.95, s * 0.14)
      context.fill()
      for (const [side, shade] of [
        [-0.62, tip],
        [1, body],
      ] as const) {
        const lift = -wing * s * 0.95
        const outer = side * s * (1.25 - Math.abs(wing) * 0.25)
        // Near and far wing, seen slightly from the side
        const ex = -s * 0.22 + side * s * 0.16
        const ey = lift - Math.abs(outer) * 0.42
        context.fillStyle = shade
        context.beginPath()
        context.moveTo(s * 0.26, -s * 0.05)
        context.quadraticCurveTo(s * 0.3 + side * s * 0.1, lift * 0.55 - s * 0.36, ex, ey)
        context.quadraticCurveTo(-s * 0.06, lift * 0.4 - s * 0.12, -s * 0.24, s * 0.02)
        context.fill()
      }
      context.restore()
    }
  }
}
