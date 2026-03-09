import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'

interface EmptyStateProps {
  icon?: ReactNode
  title: string
  description?: string
  action?: ReactNode
  className?: string
}

export function EmptyState({ icon, title, description, action, className }: EmptyStateProps) {
  return (
    <div className={cn('flex flex-col items-center justify-center py-16 px-4', className)}>
      {icon && <div className="mb-4 text-structural-light">{icon}</div>}
      <h3 className="font-heading font-bold text-lg uppercase tracking-tight text-structural mb-2">
        {title}
      </h3>
      {description && (
        <p className="font-sans text-sm text-structural-light max-w-md text-center mb-6">
          {description}
        </p>
      )}
      {action && <div>{action}</div>}
    </div>
  )
}
