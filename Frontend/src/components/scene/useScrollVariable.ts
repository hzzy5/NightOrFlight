import { useEffect, type RefObject } from 'react'

type Apply = (element: HTMLElement, rect: DOMRect, viewportHeight: number) => number

/**
 * Writes a scroll-derived number to a CSS variable on `ref`, easing towards it so that
 * mouse-wheel steps become a smooth glide. Runs only while the element is near the viewport.
 */
export function useScrollVariable(ref: RefObject<HTMLElement | null>, name: string, measure: Apply) {
  useEffect(() => {
    const element = ref.current
    if (!element || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return

    let frame = 0
    let current = measure(element, element.getBoundingClientRect(), window.innerHeight)
    element.style.setProperty(name, current.toFixed(4))

    const step = () => {
      const rect = element.getBoundingClientRect()
      const target = measure(element, rect, window.innerHeight)
      const settled = Math.abs(target - current) < 0.0005
      current = settled ? target : current + (target - current) * 0.14
      element.style.setProperty(name, current.toFixed(4))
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
  }, [ref, name, measure])
}
