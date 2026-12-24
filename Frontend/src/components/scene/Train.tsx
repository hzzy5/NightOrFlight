export function Train({ className }: { className: string }) {
  return (
    <div className={`train ${className}`}>
      <i className="train-spill" />
      <i className="train-beam" />
      <i className="train-lamp" />
    </div>
  )
}
