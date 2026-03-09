import { useState, useEffect } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { Link, Navigate } from 'react-router-dom'
import { LogOut } from 'lucide-react'
import { ProductSearch } from './components/ProductSearch'
import { CartPanel } from './components/CartPanel'
import { PaymentPanel } from './components/PaymentPanel'
import { ReceiptModal, type ReceiptData } from './components/ReceiptModal'
import { CustomerSelectModal } from './components/CustomerSelectModal'
import { Modal } from '../../components/common/Modal'
import { LoadingSpinner } from '../../components/common/LoadingSpinner'
import { PermissionGate } from '@/components/common/PermissionGate'
import { useSalesStore } from '../../stores/salesStore'
import { useAuthStore } from '../../stores/authStore'
import { useAuth } from '../../hooks/useAuth'
import { salesService } from '../../services/salesService'
import { warehouseService } from '../../services/warehouseService'
import { getCurrencySymbol } from '../../lib/utils'
import type { CartItem } from '../../lib/validations'
import type { Warehouse } from '../../types'
import toast from 'react-hot-toast'

/**
 * Auth-gated wrapper — mirrors DashboardLayout guards so that
 * the standalone /pos route is still protected.
 */
export function POSTerminal() {
  const { isAuthenticated, isEmailVerified, profile, isLoading: authLoading } = useAuth()

  if (authLoading) {
    return (
      <div className="flex h-screen items-center justify-center bg-white">
        <LoadingSpinner size="lg" />
      </div>
    )
  }
  if (!isAuthenticated) return <Navigate to="/auth" replace />
  if (!isEmailVerified) return <Navigate to="/verify-email" replace />
  if (!profile?.tenant_id) return <Navigate to="/onboarding" replace />

  return <POSTerminalInner />
}

/** Inner component — all hooks run unconditionally. */
function POSTerminalInner() {
  const queryClient = useQueryClient()
  const [showDiscountModal, setShowDiscountModal] = useState(false)
  const [showCustomerModal, setShowCustomerModal] = useState(false)
  const [discountInput, setDiscountInput] = useState('')
  const [showReceipt, setShowReceipt] = useState(false)
  const [receiptData, setReceiptData] = useState<ReceiptData | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)

  const profile = useAuthStore(s => s.profile)

  const [warehouseId, setWarehouseId] = useState<string>(
    localStorage.getItem('pos_warehouse_id') ?? ''
  )
  const [warehouses, setWarehouses] = useState<Warehouse[]>([])

  // Load warehouses on mount and auto-select the default if none stored
  useEffect(() => {
    warehouseService.getAccessible()
      .then(list => {
        const active = list.filter(w => w.is_active)
        setWarehouses(active)
        const stored = localStorage.getItem('pos_warehouse_id')
        const valid = stored && active.some(w => w.id === stored)
        if (!valid && active.length > 0) {
          // Pick default warehouse (getAll orders is_default DESC)
          const first = active[0].id
          setWarehouseId(first)
          localStorage.setItem('pos_warehouse_id', first)
        }
      })
      .catch(() => {/* non-critical — warehouse selector will show empty */})
  }, [])

  const storeAddItem = useSalesStore(s => s.addItem)
  const setCustomer = useSalesStore(s => s.setCustomer)
  const applyCartDiscount = useSalesStore(s => s.applyCartDiscount)
  const clearCart = useSalesStore(s => s.clearCart)
  const cartItems = useSalesStore(s => s.cartItems)
  const grandTotal = useSalesStore(s => s.grandTotal)
  const subtotal = useSalesStore(s => s.subtotal)
  const cartDiscount = useSalesStore(s => s.cartDiscount)
  const taxAmount = useSalesStore(s => s.taxAmount)
  const customerId = useSalesStore(s => s.customerId)
  const paymentRows = useSalesStore(s => s.paymentRows)
  const change = useSalesStore(s => s.change)

  // ProductSearch passes Omit<CartItem, 'id'> — we assign a local id before storing
  function handleAddItem(item: Omit<CartItem, 'id'>) {
    storeAddItem({ ...item, id: `local-${Date.now()}-${Math.random()}` })
  }

  function handleApplyDiscount() {
    const amount = parseFloat(discountInput)
    if (!isNaN(amount) && amount >= 0) {
      applyCartDiscount(amount)
    }
    setShowDiscountModal(false)
  }

  async function handleCompleteSale() {
    if (cartItems.length === 0) {
      toast.error('Cart is empty')
      return
    }
    if (!warehouseId) {
      toast.error('No warehouse available — check Warehouse Settings')
      return
    }
    // Snapshot before clearing
    const snapshotItems = [...cartItems]
    const snapshotPayments = [...paymentRows]
    const snapshotChange = change
    const snapshotSubtotal = subtotal
    const snapshotCartDiscount = cartDiscount
    const snapshotTaxAmount = taxAmount
    const snapshotTotal = grandTotal

    setIsSubmitting(true)
    try {
      const sale = await salesService.completeSale({
        warehouseId,
        customerId: customerId ?? undefined,
        items: snapshotItems,
        payments: snapshotPayments,
        discountAmount: snapshotCartDiscount,
        taxAmount: snapshotTaxAmount,
        subtotal: snapshotSubtotal,
        total: snapshotTotal,
      })
      setReceiptData({
        invoiceNumber: sale.invoice_number,
        createdAt: new Date().toISOString(),
        cashierName: profile?.full_name ?? '—',
        items: snapshotItems.map(item => ({
          productName: item.productName,
          variantSku: item.variantSku,
          quantity: item.quantity,
          unitPrice: item.price,
          discount: item.discount,
          lineTotal: (item.price - item.discount) * item.quantity,
        })),
        subtotal: snapshotSubtotal,
        discountAmount: snapshotCartDiscount,
        taxAmount: snapshotTaxAmount,
        total: snapshotTotal,
        payments: snapshotPayments.map(p => ({ method: p.method, amount: p.amount })),
        change: snapshotChange,
      })
      clearCart()
      setShowReceipt(true)
      toast.success(`Sale ${sale.invoice_number} completed`)
      const tenantId = useAuthStore.getState().profile?.tenant_id ?? ''
      queryClient.invalidateQueries({ queryKey: ['sales', tenantId] })
      queryClient.invalidateQueries({ queryKey: ['inventory', tenantId] })
      queryClient.invalidateQueries({ queryKey: ['dashboard', tenantId] })
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to complete sale')
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <div className="h-screen flex flex-col bg-gray-50 overflow-hidden">
      {/* Header bar */}
      <div className="h-10 bg-white border-b border-gray-200 flex items-center justify-between px-4 shrink-0">
        <p className="text-xs font-semibold text-gray-700 tracking-wide uppercase">
          POS Terminal
        </p>
        {warehouses.length > 0 && (
          <select
            value={warehouseId}
            onChange={e => {
              setWarehouseId(e.target.value)
              localStorage.setItem('pos_warehouse_id', e.target.value)
            }}
            className="text-[11px] bg-gray-50 text-gray-600 border border-gray-200 rounded px-2 py-0.5 focus:outline-none focus:border-gray-400"
          >
            {warehouses.map(w => (
              <option key={w.id} value={w.id}>{w.name}</option>
            ))}
          </select>
        )}
        <Link
          to="/dashboard"
          className="flex items-center gap-1 text-[11px] text-gray-400 hover:text-gray-700 transition-colors"
        >
          <LogOut className="w-3.5 h-3.5" />
          Exit POS
        </Link>
      </div>

      {/* Main layout: 3 columns */}
      <div className="flex flex-1 overflow-hidden">
        {/* Left: Product search */}
        <div className="w-[45%] flex flex-col overflow-hidden">
          <ProductSearch
            onAddItem={handleAddItem}
            warehouseId={warehouseId}
            onCameraClick={() => {/* camera scanning handled internally */}}
          />
        </div>

        {/* Middle: Cart */}
        <div className="w-[30%] flex flex-col overflow-hidden border-r border-gray-200">
          <CartPanel
            onDiscountClick={() => {
              setDiscountInput(String(cartDiscount || ''))
              setShowDiscountModal(true)
            }}
            onAddCustomerClick={() => setShowCustomerModal(true)}
          />
        </div>

        {/* Right: Payment */}
        <div className="w-[25%] flex flex-col overflow-hidden">
          <PaymentPanel
            onCompleteSale={handleCompleteSale}
            isSubmitting={isSubmitting}
          />
        </div>
      </div>

      {/* Discount modal */}
      <PermissionGate permission="pos.apply_discount">
        <Modal
          isOpen={showDiscountModal}
          onClose={() => setShowDiscountModal(false)}
          title="Cart Discount"
          size="sm"
        >
          <div className="flex flex-col gap-3">
            <label className="text-xs text-gray-500">
              Discount Amount ({getCurrencySymbol()})
            </label>
            <input
              type="number"
              min="0"
              step="0.01"
              value={discountInput}
              onChange={e => setDiscountInput(e.target.value)}
              className="border border-gray-300 rounded px-3 py-1.5 text-sm focus:outline-none focus:border-gray-500"
              autoFocus
            />
            <div className="flex gap-2 justify-end">
              <button
                onClick={() => setShowDiscountModal(false)}
                className="px-3 py-1.5 text-xs border border-gray-300 rounded hover:bg-gray-50 transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={handleApplyDiscount}
                className="px-3 py-1.5 text-xs bg-gray-800 text-white rounded hover:bg-gray-700 transition-colors"
              >
                Apply
              </button>
            </div>
          </div>
        </Modal>
      </PermissionGate>

      {/* Customer select modal */}
      <CustomerSelectModal
        isOpen={showCustomerModal}
        onClose={() => setShowCustomerModal(false)}
        onSelect={(id) => setCustomer(id)}
        onClear={() => setCustomer(null)}
        selectedCustomerId={customerId}
      />

      {/* Receipt modal */}
      <ReceiptModal
        isOpen={showReceipt}
        data={receiptData}
        onClose={() => setShowReceipt(false)}
        onNewSale={() => setShowReceipt(false)}
      />
    </div>
  )
}
