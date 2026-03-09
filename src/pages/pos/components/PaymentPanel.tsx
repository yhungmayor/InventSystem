import { useState } from 'react'
import { CreditCard, Banknote, Smartphone, Gift, Trash2, CheckCircle } from 'lucide-react'
import { useSalesStore } from '../../../stores/salesStore'
import { PermissionGate } from '../../../components/common/PermissionGate'
import { formatCurrency, getCurrencySymbol } from '../../../lib/utils'

interface PaymentPanelProps {
  onCompleteSale: () => void
  isSubmitting: boolean
}

type PaymentMethod = 'cash' | 'card' | 'mobile_wallet' | 'store_credit'

const METHOD_CONFIG: Record<PaymentMethod, { label: string; icon: React.ComponentType<{ className?: string }> }> = {
  cash: { label: 'Cash', icon: Banknote },
  card: { label: 'Card', icon: CreditCard },
  mobile_wallet: { label: 'Mobile', icon: Smartphone },
  store_credit: { label: 'Store Credit', icon: Gift },
}

const CASH_QUICK_AMOUNTS = [5, 10, 20, 50, 100]

export function PaymentPanel({ onCompleteSale, isSubmitting }: PaymentPanelProps) {
  const grandTotal = useSalesStore(s => s.grandTotal)
  const totalPaid = useSalesStore(s => s.totalPaid)
  const remaining = useSalesStore(s => s.remaining)
  const change = useSalesStore(s => s.change)
  const paymentRows = useSalesStore(s => s.paymentRows)
  const cartItems = useSalesStore(s => s.cartItems)
  const addPaymentRow = useSalesStore(s => s.addPaymentRow)
  const removePaymentRow = useSalesStore(s => s.removePaymentRow)
  const updatePaymentRow = useSalesStore(s => s.updatePaymentRow)

  const [showCashQuick, setShowCashQuick] = useState(false)

  function handleAddMethod(method: PaymentMethod) {
    const rowId = crypto.randomUUID()
    addPaymentRow({ id: rowId, method, amount: remaining > 0 ? remaining : 0, reference: '' })
    if (method === 'cash') setShowCashQuick(true)
  }

  function handleCashQuick(amount: number) {
    const cashRow = [...paymentRows].reverse().find(r => r.method === 'cash')
    if (cashRow) {
      updatePaymentRow(cashRow.id, { amount })
    }
    setShowCashQuick(false)
  }

  const fullyPaid = remaining === 0 && cartItems.length > 0
  const canComplete = fullyPaid && !isSubmitting

  const balanceColor = remaining > 0 ? 'text-red-500' : change > 0 ? 'text-blue-500' : 'text-green-500'
  const balanceLabel =
    remaining > 0
      ? `${formatCurrency(remaining)} due`
      : change > 0
      ? `${formatCurrency(change)} change`
      : 'Fully Paid'

  return (
    <div className="flex flex-col h-full bg-gray-50">
      <div className="px-3 py-2 border-b border-gray-200 bg-white">
        <p className="text-[10px] font-medium text-gray-400 uppercase tracking-wider mb-0.5">Payment</p>
        <p className="text-xl font-bold text-gray-800">{formatCurrency(grandTotal)}</p>
      </div>

      <div className="px-2.5 py-2 border-b border-gray-200">
        <p className="text-[10px] text-gray-400 uppercase tracking-wider mb-1.5">
          Payment Method
        </p>
        <div className="grid grid-cols-2 gap-1.5">
          {(Object.entries(METHOD_CONFIG) as [PaymentMethod, typeof METHOD_CONFIG[PaymentMethod]][]).map(
            ([method, config]) => {
              const Icon = config.icon
              return (
                <button
                  key={method}
                  onClick={() => handleAddMethod(method)}
                  aria-label={config.label}
                  className="flex items-center gap-1.5 px-2 py-1.5 border border-gray-200 bg-white rounded
                             hover:border-gray-300 hover:shadow-sm transition-all text-[11px] font-medium text-gray-700"
                >
                  <Icon className="w-3.5 h-3.5 text-gray-400" />
                  {config.label}
                </button>
              )
            }
          )}
        </div>
      </div>

      {showCashQuick && (
        <div className="px-2.5 py-2 border-b border-gray-200 bg-amber-50/50">
          <p className="text-[10px] text-gray-400 uppercase tracking-wider mb-1.5">
            Cash Tendered
          </p>
          <div className="flex flex-wrap gap-1">
            {CASH_QUICK_AMOUNTS.map(amt => (
              <button
                key={amt}
                onClick={() => handleCashQuick(amt)}
                className="px-2 py-1 border border-gray-200 bg-white rounded text-[11px] font-medium
                           hover:bg-gray-50 hover:border-gray-300 transition-colors"
              >
                {getCurrencySymbol()}{amt}
              </button>
            ))}
            <button
              onClick={() => handleCashQuick(grandTotal)}
              className="px-2 py-1 border border-gray-400 text-gray-700 rounded text-[11px] font-medium
                         hover:bg-gray-100 transition-colors"
            >
              Exact
            </button>
          </div>
        </div>
      )}

      <div className="flex-1 overflow-y-auto px-2.5 py-2 space-y-1.5">
        {paymentRows.map(row => {
          const config = METHOD_CONFIG[row.method as PaymentMethod]
          const Icon = config.icon
          return (
            <div key={row.id} className="bg-white border border-gray-200 rounded p-2">
              <div className="flex items-center gap-1.5 mb-1">
                <Icon className="w-3 h-3 text-gray-400" />
                <span className="text-[10px] font-medium text-gray-600 uppercase">{config.label}</span>
                <button
                  onClick={() => removePaymentRow(row.id)}
                  className="ml-auto text-gray-300 hover:text-red-400"
                >
                  <Trash2 className="w-3 h-3" />
                </button>
              </div>
              <div className="flex gap-1.5">
                <div className="flex-1">
                  <label className="text-[10px] text-gray-400">Amount ({getCurrencySymbol()})</label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={row.amount}
                    onChange={e => updatePaymentRow(row.id, { amount: parseFloat(e.target.value) || 0 })}
                    className="w-full border border-gray-200 rounded text-xs px-2 py-1
                               focus:outline-none focus:border-gray-400"
                  />
                </div>
                {(row.method === 'card' || row.method === 'mobile_wallet') && (
                  <div className="flex-1">
                    <label className="text-[10px] text-gray-400">Reference</label>
                    <input
                      type="text"
                      value={row.reference}
                      onChange={e => updatePaymentRow(row.id, { reference: e.target.value })}
                      placeholder="Last 4 / Ref"
                      className="w-full border border-gray-200 rounded text-xs px-2 py-1
                                 focus:outline-none focus:border-gray-400"
                    />
                  </div>
                )}
              </div>
            </div>
          )
        })}

        {paymentRows.length === 0 && (
          <p className="text-[10px] text-gray-300 text-center py-4">
            No payment added yet
          </p>
        )}
      </div>

      <div className="border-t border-gray-200 bg-white px-3 py-2 space-y-1.5">
        <div className="flex justify-between items-center text-[11px]">
          <span className="text-gray-500">Paid</span>
          <span className="text-gray-700">{formatCurrency(totalPaid)}</span>
        </div>
        <div className={`flex justify-between items-center text-xs font-semibold ${balanceColor}`}>
          <span>{remaining > 0 ? 'Remaining' : change > 0 ? 'Change' : 'Status'}</span>
          <span>{balanceLabel}</span>
        </div>

        <PermissionGate permission="pos.create_sale">
          <button
            onClick={onCompleteSale}
            disabled={!canComplete}
            className={[
              'w-full py-2.5 text-xs font-semibold uppercase tracking-wide rounded',
              'flex items-center justify-center gap-1.5 transition-all',
              canComplete
                ? 'bg-gray-800 text-white hover:bg-gray-700'
                : 'bg-gray-100 text-gray-400 cursor-not-allowed',
            ].join(' ')}
          >
            {isSubmitting ? (
              <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
            ) : (
              <>
                <CheckCircle className="w-3.5 h-3.5" />
                Complete Sale (F12)
              </>
            )}
          </button>
        </PermissionGate>
      </div>
    </div>
  )
}
