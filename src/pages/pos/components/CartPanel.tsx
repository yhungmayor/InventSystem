import { useState } from 'react'
import { Trash2, User, Tag, ShoppingCart } from 'lucide-react'
import { useSalesStore } from '../../../stores/salesStore'
import { PermissionGate } from '../../../components/common/PermissionGate'
import { ConfirmDialog } from '../../../components/common/ConfirmDialog'
import { formatCurrency, getCurrencySymbol } from '../../../lib/utils'

interface CartPanelProps {
  onDiscountClick: () => void
  onAddCustomerClick: () => void
}

export function CartPanel({ onDiscountClick, onAddCustomerClick }: CartPanelProps) {
  const cartItems = useSalesStore(s => s.cartItems)
  const subtotal = useSalesStore(s => s.subtotal)
  const cartDiscount = useSalesStore(s => s.cartDiscount)
  const taxAmount = useSalesStore(s => s.taxAmount)
  const grandTotal = useSalesStore(s => s.grandTotal)
  const customerId = useSalesStore(s => s.customerId)
  const updateQty = useSalesStore(s => s.updateQty)
  const removeItem = useSalesStore(s => s.removeItem)
  const clearCart = useSalesStore(s => s.clearCart)
  const updateItemDiscount = useSalesStore(s => s.updateItemDiscount)

  const [showClearConfirm, setShowClearConfirm] = useState(false)
  const [editingDiscountFor, setEditingDiscountFor] = useState<string | null>(null)
  const [discountInput, setDiscountInput] = useState('')

  function commitItemDiscount(variantId: string) {
    const val = parseFloat(discountInput)
    if (!isNaN(val)) {
      updateItemDiscount(variantId, val)
    }
    setEditingDiscountFor(null)
    setDiscountInput('')
  }

  if (cartItems.length === 0) {
    return (
      <div className="flex flex-col h-full">
        <div className="px-3 py-2 border-b border-gray-200 bg-white">
          <p className="text-[10px] font-medium text-gray-400 uppercase tracking-wider">Cart</p>
        </div>
        <div className="flex-1 flex flex-col items-center justify-center text-gray-300 gap-2">
          <ShoppingCart className="w-8 h-8" />
          <p className="text-xs">Cart is empty</p>
          <p className="text-[10px] text-gray-300">Search or scan a product</p>
        </div>
      </div>
    )
  }

  return (
    <div className="flex flex-col h-full">
      <div className="px-3 py-2 border-b border-gray-200 bg-white flex items-center justify-between">
        <p className="text-[10px] font-medium text-gray-400 uppercase tracking-wider">
          Cart — {cartItems.length} item{cartItems.length !== 1 ? 's' : ''}
        </p>
        <div className="flex gap-1">
          <button
            onClick={onAddCustomerClick}
            className="flex items-center gap-1 px-1.5 py-0.5 border border-gray-200 rounded text-gray-500
                       hover:border-gray-400 hover:text-gray-700 text-[10px] transition-colors"
          >
            <User className="w-3 h-3" />
            {customerId ? 'Customer ✓' : 'Customer'}
          </button>
          <PermissionGate permission="pos.apply_discount">
            <button
              onClick={onDiscountClick}
              className="flex items-center gap-1 px-1.5 py-0.5 border border-gray-200 rounded text-gray-500
                         hover:border-gray-400 hover:text-gray-700 text-[10px] transition-colors"
            >
              <Tag className="w-3 h-3" />
              Discount
            </button>
          </PermissionGate>
          <button
            onClick={() => setShowClearConfirm(true)}
            className="px-1.5 py-0.5 border border-gray-200 rounded text-gray-400
                       hover:border-red-300 hover:text-red-500 text-[10px] transition-colors"
          >
            Clear
          </button>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto">
        {cartItems.map(item => (
          <div
            key={item.variantId}
            className="flex items-start gap-2 px-2.5 py-2 border-b border-gray-100 hover:bg-gray-50/50"
          >
            <div className="flex-1 min-w-0">
              <p className="font-medium text-gray-800 text-[11px] leading-tight truncate">{item.productName}</p>
              <p className="text-[10px] text-gray-400">{item.variantSku}</p>
              <p className="text-[11px] text-gray-600 mt-0.5">{formatCurrency(item.price)}</p>

              {editingDiscountFor === item.variantId ? (
                <div className="flex items-center gap-1 mt-0.5">
                  <span className="text-[10px] text-gray-400">Disc {getCurrencySymbol()}</span>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={discountInput}
                    onChange={e => setDiscountInput(e.target.value)}
                    onBlur={() => commitItemDiscount(item.variantId)}
                    onKeyDown={e => e.key === 'Enter' && commitItemDiscount(item.variantId)}
                    className="w-14 border border-gray-300 rounded text-[10px] px-1 py-0.5 focus:outline-none focus:border-gray-500"
                    autoFocus
                  />
                </div>
              ) : (
                item.discount > 0 && (
                  <p
                    className="text-[10px] text-amber-600 cursor-pointer mt-0.5"
                    onClick={() => {
                      setEditingDiscountFor(item.variantId)
                      setDiscountInput(String(item.discount))
                    }}
                  >
                    -{formatCurrency(item.discount)} disc
                  </p>
                )
              )}
              {editingDiscountFor !== item.variantId && item.discount === 0 && (
                <button
                  className="text-[10px] text-gray-400 hover:text-gray-600 mt-0.5"
                  onClick={() => {
                    setEditingDiscountFor(item.variantId)
                    setDiscountInput('0')
                  }}
                >
                  + discount
                </button>
              )}
            </div>

            <div className="flex items-center gap-0.5 mt-0.5">
              <button
                aria-label="-"
                onClick={() => updateQty(item.variantId, item.quantity - 1)}
                className="w-6 h-6 border border-gray-200 rounded flex items-center justify-center
                           text-xs font-medium hover:bg-gray-100 transition-colors"
              >
                -
              </button>
              <span className="w-6 text-center text-xs font-semibold text-gray-700">
                {item.quantity}
              </span>
              <button
                aria-label="+"
                onClick={() => updateQty(item.variantId, item.quantity + 1)}
                disabled={item.quantity >= item.maxStock}
                className="w-6 h-6 border border-gray-200 rounded flex items-center justify-center
                           text-xs font-medium hover:bg-gray-100 transition-colors
                           disabled:opacity-40 disabled:cursor-not-allowed"
              >
                +
              </button>
            </div>

            <div className="text-right mt-0.5">
              <p className="text-[11px] font-semibold text-gray-800">
                {formatCurrency((item.price - item.discount) * item.quantity)}
              </p>
              <button
                onClick={() => removeItem(item.variantId)}
                className="mt-0.5 text-gray-300 hover:text-red-400 transition-colors"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        ))}
      </div>

      <div className="border-t border-gray-200 bg-white px-3 py-2 space-y-1">
        <div className="flex justify-between text-[11px]">
          <span className="text-gray-500">Subtotal</span>
          <span className="text-gray-700">{formatCurrency(subtotal)}</span>
        </div>
        {cartDiscount > 0 && (
          <div className="flex justify-between text-[11px] text-amber-600">
            <span>Discount</span>
            <span>-{formatCurrency(cartDiscount)}</span>
          </div>
        )}
        {taxAmount > 0 && (
          <div className="flex justify-between text-[11px] text-gray-500">
            <span>Tax</span>
            <span>{formatCurrency(taxAmount)}</span>
          </div>
        )}
        <div className="flex justify-between text-sm font-bold border-t border-gray-200 pt-1.5 mt-1">
          <span className="text-gray-800">TOTAL</span>
          <span className="text-gray-900">{formatCurrency(grandTotal)}</span>
        </div>
      </div>

      <ConfirmDialog
        isOpen={showClearConfirm}
        onClose={() => setShowClearConfirm(false)}
        title="Clear Cart"
        message="Remove all items from the cart? This cannot be undone."
        confirmLabel="Clear Cart"
        onConfirm={() => { clearCart(); setShowClearConfirm(false) }}
        variant="danger"
      />
    </div>
  )
}
