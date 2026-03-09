import { clsx, type ClassValue } from 'clsx'
import { twMerge } from 'tailwind-merge'
import { format, formatDistanceToNow } from 'date-fns'
import { useAuthStore } from '@/stores/authStore'

/** Map each supported currency to an appropriate locale for Intl.NumberFormat */
const CURRENCY_LOCALE_MAP: Record<string, string> = {
  GBP: 'en-GB',
  USD: 'en-US',
  EUR: 'en-IE',
  PKR: 'en-PK',
  INR: 'en-IN',
  AED: 'en-AE',
  SAR: 'en-SA',
  CAD: 'en-CA',
  AUD: 'en-AU',
}

/** Resolve the tenant's currency code, or fall back to GBP. */
function resolveCurrency(override?: string): string {
  return override ?? useAuthStore.getState().tenant?.currency ?? 'GBP'
}

/**
 * Merge Tailwind classes with conflict resolution.
 * Usage: cn('px-4 py-2', condition && 'bg-red-500', 'px-6')
 * Result: 'py-2 px-6' (px-6 wins over px-4)
 */
export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

/**
 * Format a number as currency using the tenant's currency code.
 * Falls back to GBP if no tenant data is loaded.
 * Example: formatCurrency(1234.5) → '£1,234.50' (when tenant currency is GBP)
 */
export function formatCurrency(amount: number, currency?: string): string {
  const code = resolveCurrency(currency)
  const locale = CURRENCY_LOCALE_MAP[code] ?? 'en'
  return new Intl.NumberFormat(locale, {
    style: 'currency',
    currency: code,
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount)
}

/**
 * Get the bare currency symbol for the tenant's currency.
 * Example: getCurrencySymbol() → '£' (when tenant currency is GBP)
 */
export function getCurrencySymbol(currency?: string): string {
  const code = resolveCurrency(currency)
  const locale = CURRENCY_LOCALE_MAP[code] ?? 'en'
  return (
    new Intl.NumberFormat(locale, { style: 'currency', currency: code })
      .formatToParts(0)
      .find(p => p.type === 'currency')?.value ?? code
  )
}

/**
 * Format a date string or Date object.
 * Example: formatDate('2026-03-08T14:30:00Z') → '08 Mar 2026'
 * Example: formatDate('2026-03-08T14:30:00Z', 'dd/MM/yyyy HH:mm') → '08/03/2026 14:30'
 */
export function formatDate(date: string | Date, formatStr = 'dd MMM yyyy'): string {
  const d = typeof date === 'string' ? new Date(date) : date
  return format(d, formatStr)
}

/**
 * Format a date as relative time.
 * Example: formatRelativeDate('2026-03-07T14:30:00Z') → '1 day ago'
 */
export function formatRelativeDate(date: string | Date): string {
  const d = typeof date === 'string' ? new Date(date) : date
  return formatDistanceToNow(d, { addSuffix: true })
}

/**
 * Generate a URL-safe slug from a string.
 * Example: slugify('My Business Name') → 'my-business-name'
 */
export function slugify(text: string): string {
  return text
    .toLowerCase()
    .trim()
    .replace(/[^\w\s-]/g, '')
    .replace(/[\s_]+/g, '-')
    .replace(/^-+|-+$/g, '')
}
