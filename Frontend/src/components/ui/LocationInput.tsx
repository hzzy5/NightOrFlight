import { Icon } from './Icon'

interface LocationInputProps {
  id: string
  label: string
  value: string
  placeholder: string
  clearLabel: string
  onChange: (value: string) => void
  onFocus: () => void
  onClear: () => void
}

export function LocationInput({
  id,
  label,
  value,
  placeholder,
  clearLabel,
  onChange,
  onFocus,
  onClear,
}: LocationInputProps) {
  return (
    <div className={`location-input ${value ? 'location-input--filled' : ''}`}>
      <span className="input-icon">
        <Icon name="pin" size={18} />
      </span>
      <label className="input-copy" htmlFor={id}>
        <small>{label}</small>
        <input
          id={id}
          type="text"
          className="input-field"
          value={value}
          placeholder={placeholder}
          autoComplete="off"
          onFocus={onFocus}
          onChange={(event) => onChange(event.target.value)}
        />
      </label>
      {value ? (
        <button
          type="button"
          className="input-clear"
          aria-label={clearLabel}
          onClick={onClear}
        >
          <Icon name="close" size={15} />
        </button>
      ) : (
        <Icon name="arrow" size={18} />
      )}
    </div>
  )
}
