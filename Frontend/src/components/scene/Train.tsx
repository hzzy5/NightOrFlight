import type { Ref } from 'react'

export function Train({ className, ref }: { className: string; ref?: Ref<HTMLDivElement> }) {
  return (
    <div ref={ref} className={`train ${className}`}>
      <i className="train-spill" />
      <i className="train-beam" />
      <i className="train-lamp" />
    </div>
  )
}
