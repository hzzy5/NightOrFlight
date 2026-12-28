import { useRef } from 'react'
import { Palms } from './Palms'
import { Train } from './Train'
import { useScrollVariable } from './useScrollVariable'
import './scene.css'

/** 0 when the strip enters at the bottom of the window, 1 when it leaves at the top. */
const passed = (_: HTMLElement, rect: DOMRect, viewportHeight: number) =>
  Math.min(1, Math.max(0, (viewportHeight - rect.top) / (viewportHeight + rect.height)))

/** A close-up night train that rolls past as the reader scrolls. */
export function TrainPass() {
  const ref = useRef<HTMLDivElement | null>(null)
  useScrollVariable(ref, '--passed', passed)

  return (
    <div ref={ref} className="train-pass" aria-hidden="true">
      <Palms gap={9} />
      <div className="rail-track" />
      <Train className="train--scrolled" />
    </div>
  )
}
