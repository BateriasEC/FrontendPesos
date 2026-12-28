import type { InputHTMLAttributes, TextareaHTMLAttributes } from 'react'

interface TextFieldProps extends InputHTMLAttributes<HTMLInputElement> {
  label?: string
  labelClassName?: string
  hint?: string
}

export function TextField({
  label,
  labelClassName = 'text-gray-300',
  hint,
  className = '',
  ...props
}: TextFieldProps) {
  return (
    <div className="w-full">
      {label && (
        <label className={`block text-xs font-medium mb-1 ${labelClassName}`}>
          {label}
        </label>
      )}
      <input {...props} className={`input ${className}`} />
      {hint && <p className="mt-1 text-[11px] text-gray-400">{hint}</p>}
    </div>
  )
}

interface TextAreaFieldProps extends TextareaHTMLAttributes<HTMLTextAreaElement> {
  label?: string
}

export function TextAreaField({
  label,
  className = '',
  ...props
}: TextAreaFieldProps) {
  return (
    <div className="w-full">
      {label && (
        <label className="block text-xs font-medium text-gray-300 mb-1">
          {label}
        </label>
      )}
      <textarea {...props} className={`input ${className}`} />
    </div>
  )
}

interface CheckboxFieldProps {
  label: string
  checked: boolean
  onChange: (checked: boolean) => void
  disabled?: boolean
}

export function CheckboxField({
  label,
  checked,
  onChange,
  disabled = false,
}: CheckboxFieldProps) {
  return (
    <label
      className={`inline-flex items-center gap-2.5 select-none text-sm ${
        disabled ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer text-gray-200'
      }`}
    >
      <input
        type="checkbox"
        checked={checked}
        disabled={disabled}
        onChange={(e) => onChange(e.target.checked)}
      />
      <span>{label}</span>
    </label>
  )
}
