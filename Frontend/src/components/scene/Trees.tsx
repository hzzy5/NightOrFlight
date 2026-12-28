import { useState } from 'react'
import { seededRandom } from './live/view'

/** Cells of the picture strip: TREE_CELL metres wide, one tree each: linden, poplar, pine, birch, cypress, plane */
const CELLS = [
  // Where the trunk stands, as a share of the width
  0.507, 0.505, 0.505, 0.497, 0.504, 0.544, 0.467, 0.493, 0.499, 0.52, 0.49, 0.496,
]
const TREE_CELL = 8.4
/** Metres planted beyond the edge of the screen, so that no tree ends there */
const MARGIN = 8
/** Metres of ground below the trunk in the picture */
const ROOT = 0.35

interface Tree {
  cell: number
  /** Metres from the middle of the window to the foot of the trunk */
  x: number
  /** Metres from the lower edge of the track to the foot */
  foot: number
  scale: number
  mirrored: boolean
  /** Seconds for one sway in the wind, and where in it the tree starts */
  sway: number
  phase: number
}

/**
 * Plants a row of trees: groups of one to four with clear views of the sea in between. No tree
 * looks like its neighbours, and every visit gets a row of its own.
 */
function plant(seed: number, gap: number, reach: number): Tree[] {
  const random = seededRandom(seed)
  const between = (low: number, high: number) => low + (high - low) * random()
  const trees: Tree[] = []
  const recent: number[] = []
  let x = -reach + between(0, gap)
  while (x < reach) {
    const size = random() < 0.35 ? 1 : random() < 0.6 ? 2 : random() < 0.7 ? 3 : 4
    for (let i = 0; i < size; i++) {
      let cell = Math.floor(random() * CELLS.length)
      while (recent.includes(cell)) cell = (cell + 1) % CELLS.length
      recent.push(cell)
      if (recent.length > 5) recent.shift()
      trees.push({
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
  return trees.sort((a, b) => b.foot - a.foot)
}

const metres = (value: number) => `calc(var(--m) * ${value.toFixed(3)})`

/**
 * Procedurally planted trees behind the railway; `gap` is the usual distance between groups and
 * `metre` the smallest size of a metre in pixels. The row is as long as the screen is wide.
 */
export function Trees({ gap, metre }: { gap: number; metre: number }) {
  const [trees] = useState(() => plant(Math.floor(Math.random() * 1e9), gap, Math.max(window.screen.width, window.innerWidth) / 2 / metre + MARGIN))
  return (
    <div className="trees">
      {trees.map((tree, i) => {
        const base = CELLS[tree.cell]
        return (
          <i
            key={i}
            className="tree"
            style={{
              left: `calc(50% + var(--m) * ${(tree.x - base * TREE_CELL * tree.scale).toFixed(3)})`,
              bottom: metres(tree.foot - ROOT * tree.scale),
              width: metres(TREE_CELL * tree.scale),
              backgroundPositionX: `${((tree.cell / (CELLS.length - 1)) * 100).toFixed(4)}%`,
              backgroundSize: `${CELLS.length * 100}% 100%`,
              transformOrigin: `${(base * 100).toFixed(1)}% 97%`,
              scale: tree.mirrored ? '-1 1' : undefined,
              animationDuration: `${tree.sway.toFixed(2)}s`,
              animationDelay: `${(-tree.phase).toFixed(2)}s`,
            }}
          />
        )
      })}
    </div>
  )
}
