import { type InputHTMLAttributes, forwardRef } from 'react'
import { cn } from '@/lib/utils'

interface FormFieldProps extends InputHTMLAttributes<HTMLInputElement> {
  label: string
  error?: string
  icon?: React.ReactNode
}

export const FormField = forwardRef<HTMLInputElement, FormFieldProps>(
  ({ label, error, icon, className, id, ...props }, ref) => {
    const fieldId = id || label.toLowerCase().replace(/\s+/g, '-')

    return (
      <div>
        <label
          htmlFor={fieldId}
          className="block text-xs font-mono font-semibold text-gray-600 mb-1.5 uppercase"
        >
          {label}
        </label>
        <div className="relative">
          {icon && (
            <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
              {icon}
            </div>
          )}
          <input
            ref={ref}
            id={fieldId}
            className={cn(
              'block w-full py-2.5 bg-white border border-gray-300 text-structural font-mono text-sm',
              'placeholder-gray-400 focus:outline-none focus:ring-1 focus:ring-accent-orange focus:border-accent-orange transition-colors',
              icon ? 'pl-10 pr-3' : 'px-3',
              error && 'border-red-500 focus:ring-red-500 focus:border-red-500',
              className
            )}
            {...props}
          />
        </div>
        {error && (
          <p className="mt-1 text-xs font-mono text-red-600">{error}</p>
        )}
      </div>
    )
  }
)

FormField.displayName = 'FormField'
