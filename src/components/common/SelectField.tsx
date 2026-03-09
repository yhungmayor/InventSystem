import { type SelectHTMLAttributes, forwardRef } from 'react'
import { cn } from '@/lib/utils'

interface SelectOption {
  value: string
  label: string
}

interface SelectFieldProps extends SelectHTMLAttributes<HTMLSelectElement> {
  label: string
  options: SelectOption[]
  error?: string
  placeholder?: string
}

export const SelectField = forwardRef<HTMLSelectElement, SelectFieldProps>(
  ({ label, options, error, placeholder, className, id, ...props }, ref) => {
    const fieldId = id || label.toLowerCase().replace(/\s+/g, '-')

    return (
      <div>
        <label
          htmlFor={fieldId}
          className="block text-xs font-mono font-semibold text-gray-600 mb-1.5 uppercase"
        >
          {label}
        </label>
        <select
          ref={ref}
          id={fieldId}
          className={cn(
            'block w-full py-2.5 px-3 bg-white border border-gray-300 text-structural font-mono text-sm',
            'focus:outline-none focus:ring-1 focus:ring-accent-orange focus:border-accent-orange transition-colors',
            error && 'border-red-500 focus:ring-red-500 focus:border-red-500',
            className
          )}
          {...props}
        >
          {placeholder && (
            <option value="" disabled>
              {placeholder}
            </option>
          )}
          {options.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>
        {error && (
          <p className="mt-1 text-xs font-mono text-red-600">{error}</p>
        )}
      </div>
    )
  }
)

SelectField.displayName = 'SelectField'
