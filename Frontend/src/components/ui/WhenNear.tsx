import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Contained } from './Contained'

/**
 * Mounts its children when the page has come to rest after loading, or earlier if they are about
 * to scroll into view; until then shows `placeholder`.
 */
export function WhenNear({ children, placeholder }: { children: ReactNode; placeholder: ReactNode }) {
  const ref = useRef<HTMLDivElement | null>(null)
  const [near, setNear] = useState(false)

  useEffect(() => {
    const element = ref.current
    if (!element) return
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return
        setNear(true)
        observer.disconnect()
      },
      { rootMargin: '200px 0px' },
    )
    observer.observe(element)
    // Ahead of time, because mounting something large in the middle of scrolling causes a hitch
    const timer = window.setTimeout(() => setNear(true), 3000)
    return () => {
      observer.disconnect()
      window.clearTimeout(timer)
    }
  }, [])

  return <div ref={ref}>{near ? <Contained fallback={placeholder}>{children}</Contained> : placeholder}</div>
}
