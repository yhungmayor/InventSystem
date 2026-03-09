import { create } from 'zustand'
import type { CartItem, PaymentRow } from '../lib/validations'

// ─── COMPUTED TOTALS HELPER ───────────────────────────────────────────────────

function computeTotals(
  cartItems: CartItem[],
  cartDiscount: number,
  taxRate: number,
  paymentRows: PaymentRow[]
) {
  const subtotal = cartItems.reduce(
    (sum, item) => sum + (item.price - item.discount) * item.quantity,
    0
  )
  const discountedSubtotal = Math.max(0, subtotal - cartDiscount)
  const taxAmount = discountedSubtotal * taxRate
  const grandTotal = discountedSubtotal + taxAmount
  const totalPaid = paymentRows.reduce((sum, p) => sum + p.amount, 0)
  const diff = totalPaid - grandTotal
  return {
    subtotal,
    discountedSubtotal,
    taxAmount,
    grandTotal,
    totalPaid,
    change: diff > 0 ? diff : 0,
    remaining: diff < 0 ? -diff : 0,
  }
}

// ─── STATE SHAPE ──────────────────────────────────────────────────────────────

interface SalesState {
  // ── Cart ──────────────────────────────────────────────────────────────────
  cartItems: CartItem[]
  cartDiscount: number
  taxRate: number
  customerId: string | null
  paymentRows: PaymentRow[]

  // ── Computed (updated on every cart mutation) ─────────────────────────────
  subtotal: number
  discountedSubtotal: number
  taxAmount: number
  grandTotal: number
  totalPaid: number
  change: number
  remaining: number

  // ── Cart actions ──────────────────────────────────────────────────────────
  addItem: (item: CartItem) => void
  removeItem: (variantId: string) => void
  updateQty: (variantId: string, qty: number) => void
  updateItemDiscount: (variantId: string, discount: number) => void
  setCustomer: (customerId: string | null) => void
  applyCartDiscount: (amount: number) => void
  setTaxRate: (rate: number) => void
  addPaymentRow: (row: PaymentRow) => void
  removePaymentRow: (id: string) => void
  updatePaymentRow: (id: string, updates: Partial<PaymentRow>) => void
  clearCart: () => void

  // ── Reset ─────────────────────────────────────────────────────────────────
  reset: () => void
}

// ─── INITIAL DEFAULTS ────────────────────────────────────────────────────────

const emptyTotals = computeTotals([], 0, 0, [])

// ─── STORE ────────────────────────────────────────────────────────────────────

export const useSalesStore = create<SalesState>()((set, get) => ({
  // ── Cart initial state ────────────────────────────────────────────────────
  cartItems: [],
  cartDiscount: 0,
  taxRate: 0,
  customerId: null,
  paymentRows: [],
  ...emptyTotals,

  // ── Cart actions ──────────────────────────────────────────────────────────

  addItem: (item) => {
    set(state => {
      let cartItems: CartItem[]
      const existing = state.cartItems.find(c => c.variantId === item.variantId)
      if (existing) {
        cartItems = state.cartItems.map(c =>
          c.variantId === item.variantId
            ? { ...c, quantity: Math.min(c.quantity + item.quantity, c.maxStock) }
            : c
        )
      } else {
        const capped = { ...item, quantity: Math.min(item.quantity, item.maxStock) }
        cartItems = [...state.cartItems, capped]
      }
      return { cartItems, ...computeTotals(cartItems, state.cartDiscount, state.taxRate, state.paymentRows) }
    })
  },

  removeItem: (variantId) => {
    set(state => {
      const cartItems = state.cartItems.filter(c => c.variantId !== variantId)
      return { cartItems, ...computeTotals(cartItems, state.cartDiscount, state.taxRate, state.paymentRows) }
    })
  },

  updateQty: (variantId, qty) => {
    if (qty <= 0) {
      get().removeItem(variantId)
      return
    }
    set(state => {
      const cartItems = state.cartItems.map(c =>
        c.variantId === variantId ? { ...c, quantity: Math.min(qty, c.maxStock) } : c
      )
      return { cartItems, ...computeTotals(cartItems, state.cartDiscount, state.taxRate, state.paymentRows) }
    })
  },

  updateItemDiscount: (variantId, discount) => {
    set(state => {
      const cartItems = state.cartItems.map(c =>
        c.variantId === variantId ? { ...c, discount: Math.max(0, discount) } : c
      )
      return { cartItems, ...computeTotals(cartItems, state.cartDiscount, state.taxRate, state.paymentRows) }
    })
  },

  setCustomer: (customerId) => set({ customerId }),

  applyCartDiscount: (amount) => {
    set(state => {
      const cartDiscount = Math.max(0, amount)
      return { cartDiscount, ...computeTotals(state.cartItems, cartDiscount, state.taxRate, state.paymentRows) }
    })
  },

  setTaxRate: (rate) => {
    set(state => {
      const taxRate = Math.max(0, rate)
      return { taxRate, ...computeTotals(state.cartItems, state.cartDiscount, taxRate, state.paymentRows) }
    })
  },

  addPaymentRow: (row) => {
    set(state => {
      const paymentRows = [...state.paymentRows, row]
      return { paymentRows, ...computeTotals(state.cartItems, state.cartDiscount, state.taxRate, paymentRows) }
    })
  },

  removePaymentRow: (id) => {
    set(state => {
      const paymentRows = state.paymentRows.filter(p => p.id !== id)
      return { paymentRows, ...computeTotals(state.cartItems, state.cartDiscount, state.taxRate, paymentRows) }
    })
  },

  updatePaymentRow: (id, updates) => {
    set(state => {
      const paymentRows = state.paymentRows.map(p => p.id === id ? { ...p, ...updates } : p)
      return { paymentRows, ...computeTotals(state.cartItems, state.cartDiscount, state.taxRate, paymentRows) }
    })
  },

  clearCart: () => {
    set({
      cartItems: [],
      cartDiscount: 0,
      customerId: null,
      paymentRows: [],
      ...computeTotals([], 0, get().taxRate, []),
    })
  },

  // ── Reset ─────────────────────────────────────────────────────────────────

  reset: () => {
    set({
      cartItems: [],
      cartDiscount: 0,
      taxRate: 0,
      customerId: null,
      paymentRows: [],
      ...emptyTotals,
    })
  },
}))
