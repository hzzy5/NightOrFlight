import { useState } from 'react'
import { seededRandom } from './live/view'

/** Cells of the picture strip: PALM_CELL metres wide, one palm each, all grown from different seeds */
const CELLS = [
  // Where the trunk stands, as a share of the width
  0.575, 0.497, 0.469, 0.446, 0.629, 0.454, 0.59, 0.524, 0.56, 0.496, 0.547, 0.451,
]
const PALM_CELL = 8.4
/** Metres covered to both sides of the middle, enough for very wide windows */
const REACH = 100
/** Metres of ground below the trunk in the picture */
const ROOT = 0.35

interface Palm {
  cell: number
  /** Metres from the middle of the window to the foot of the trunk */
  x: number
  /** Metres from the lower edge of the track to the foot */
  foot: number
  scale: number
  mirrored: boolean
  /** Seconds for one sway in the wind, and where in it the palm starts */
  sway: number
  phase: number
}

/**
 * Plants a row of palms: groups of one to four with clear views of the sea in between. No palm
 * looks like its neighbours, and every visit gets a row of its own.
 */
function plant(seed: number, gap: number): Palm[] {
  const random = seededRandom(seed)
  const between = (low: number, high: number) => low + (high - low) * random()
  const palms: Palm[] = []
  const recent: number[] = []
  let x = -REACH + between(0, gap)
  while (x < REACH) {
    const size = random() < 0.35 ? 1 : random() < 0.6 ? 2 : random() < 0.7 ? 3 : 4
    for (let i = 0; i < size; i++) {
      let cell = Math.floor(random() * CELLS.length)
      while (recent.includes(cell)) cell = (cell + 1) % CELLS.length
      recent.push(cell)
      if (recent.length > 5) recent.shift()
      palms.push({
        cell,
        x,
        foot: between(3.3, 3.75),
        scale: between(0.78, 1),
        mirrored: random() < 0.5,
        sway: between(5, 9),
        phase: between(0, 9),
      })
      x += between(1.6, 3.4)
    }
    x += between(gap * 0.55, gap * 1.45)
  }
  // Those farther back are drawn first
  return palms.sort((a, b) => b.foot - a.foot)
}

const metres = (value: number) => `calc(var(--m) * ${value.toFixed(3)})`

/** Procedurally planted palms behind the railway; `gap` is the usual distance between groups. */
export function Palms({ gap }: { gap: number }) {
  const [palms] = useState(() => plant(Math.floor(Math.random() * 1e9), gap))
  return (
    <div className="palms">
      {palms.map((palm, i) => {
        const base = CELLS[palm.cell]
        return (
          <i
            key={i}
            className="palm"
            style={{
              left: `calc(50% + var(--m) * ${(palm.x - base * PALM_CELL * palm.scale).toFixed(3)})`,
              bottom: metres(palm.foot - ROOT * palm.scale),
              width: metres(PALM_CELL * palm.scale),
              backgroundPositionX: `${((palm.cell / (CELLS.length - 1)) * 100).toFixed(4)}%`,
              backgroundSize: `${CELLS.length * 100}% 100%`,
              transformOrigin: `${(base * 100).toFixed(1)}% 97%`,
              scale: palm.mirrored ? '-1 1' : undefined,
              animationDuration: `${palm.sway.toFixed(2)}s`,
              animationDelay: `${(-palm.phase).toFixed(2)}s`,
            }}
          />
        )
      })}
    </div>
  )
}
