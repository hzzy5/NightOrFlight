import { useRef } from 'react'
import { Train } from './Train'
import { useScrollVariable } from './useScrollVariable'
import './scene.css'

/** 0 when the strip enters at the bottom of the window, 1 when it leaves at the top. */
const passed = (_: HTMLElement, rect: DOMRect, viewportHeight: number) =>
  Math.min(1, Math.max(0, (viewportHeight - rect.top) / (viewportHeight + rect.height)))

/**
 * A close-up night train that rolls past as the reader scrolls. The street behind the line shows
 * what this site compares; its figures are those of the impact section.
 */
export function TrainPass() {
  const ref = useRef<HTMLDivElement | null>(null)
  // Only the train hears of the scrolling, so nothing else needs a new layout
  const train = useRef<HTMLDivElement | null>(null)
  useScrollVariable(ref, '--passed', passed, true, train)

  return (
    <div ref={ref} className="train-pass" aria-hidden="true">
      <div className="street" />
      <div className="rail-track" />
      <Train ref={train} className="train--scrolled" />
    </div>
  )
}
