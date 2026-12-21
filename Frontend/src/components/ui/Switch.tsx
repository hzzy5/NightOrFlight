interface SwitchProps {
  checked: boolean
  onChange: () => void
  label: string
  description: string
}

export function Switch({ checked, onChange, label, description }: SwitchProps) {
  return (
    <button
      type="button"
      className="switch-row"
      role="switch"
      aria-checked={checked}
      onClick={onChange}
    >
      <span className={`switch ${checked ? 'switch--on' : ''}`}>
        <span />
      </span>
      <span>
        <strong>{label}</strong>
        <small>{description}</small>
      </span>
    </button>
  )
}
