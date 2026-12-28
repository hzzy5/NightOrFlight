import { useEffect, type RefObject } from 'react'

type Apply = (element: HTMLElement, rect: DOMRect, viewportHeight: number) => number

/** Safari, the only browser that knows this font keyword; scene.css uses the same check */
const SAFARI = CSS.supports('font: -apple-system-body')
/**
 * Layers that move with the scroll position need no script: most browsers do it in CSS. In Safari
 * the layers stay with the page, because anything a script moves lags behind its scrolling.
 */
export const SCROLL_LINKED = !SAFARI && !CSS.supports('animation-timeline: scroll()')

/**
 * Writes a scroll-derived number to a CSS variable on `ref`, easing towards it so that
 * mouse-wheel steps become a smooth glide. Runs only while the element is near the viewport.
 * `target` receives the variable if it is not the measured element itself.
 */
export function useScrollVariable(ref: RefObject<HTMLElement | null>, name: string, measure: Apply, enabled = true, target?: RefObject<HTMLElement | null>) {
  useEffect(() => {
    const element = ref.current
    const receiver = target?.current ?? element
    if (!element || !receiver || !enabled || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return

    let frame = 0
    let current = measure(element, element.getBoundingClientRect(), window.innerHeight)
    receiver.style.setProperty(name, current.toFixed(4))

    const step = () => {
      const rect = element.getBoundingClientRect()
      const goal = measure(element, rect, window.innerHeight)
      const settled = Math.abs(goal - current) < 0.0005
      current = settled ? goal : current + (goal - current) * 0.14
      receiver.style.setProperty(name, current.toFixed(4))
      frame = settled ? 0 : requestAnimationFrame(step)
    }
    const onScroll = () => {
      const rect = element.getBoundingClientRect()
      const near = rect.bottom > -window.innerHeight && rect.top < window.innerHeight * 2
      if (near && !frame) frame = requestAnimationFrame(step)
    }

    window.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('resize', onScroll)
    return () => {
      cancelAnimationFrame(frame)
      window.removeEventListener('scroll', onScroll)
      window.removeEventListener('resize', onScroll)
    }
  }, [ref, name, measure, enabled, target])
}
