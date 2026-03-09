import { useState, useEffect } from 'react'
import { Search, User, X as XIcon } from 'lucide-react'
import { Modal } from '../../../components/common/Modal'
import { customerService, type Customer } from '../../../services/customerService'
import { useDebounce } from '../../../hooks/useDebounce'

interface CustomerSelectModalProps {
  isOpen: boolean
  onClose: () => void
  onSelect: (customerId: string, customerName: string) => void
  onClear: () => void
  selectedCustomerId: string | null
}

export function CustomerSelectModal({
  isOpen,
  onClose,
  onSelect,
  onClear,
  selectedCustomerId,
}: CustomerSelectModalProps) {
  const [query, setQuery] = useState('')
  const [results, setResults] = useState<Customer[]>([])
  const [isLoading, setIsLoading] = useState(false)
  const [selectedName, setSelectedName] = useState<string | null>(null)

  const debouncedQuery = useDebounce(query, 300)

  // Fetch customers when debounced query changes
  useEffect(() => {
    if (!isOpen) return
    setIsLoading(true)
    customerService
      .getList({ search: debouncedQuery || undefined, isActive: true, page: 1, pageSize: 20 })
      .then(({ data }) => setResults(data))
      .catch(() => setResults([]))
      .finally(() => setIsLoading(false))
  }, [debouncedQuery, isOpen])

  // Fetch selected customer name on open
  useEffect(() => {
    if (!isOpen || !selectedCustomerId) {
      setSelectedName(null)
      return
    }
    customerService
      .getById(selectedCustomerId)
      .then(c => setSelectedName(c.name))
      .catch(() => setSelectedName(null))
  }, [isOpen, selectedCustomerId])

  // Reset search when modal closes
  useEffect(() => {
    if (!isOpen) {
      setQuery('')
      setResults([])
    }
  }, [isOpen])

  function handleSelect(customer: Customer) {
    onSelect(customer.id, customer.name)
    onClose()
  }

  function handleClear() {
    onClear()
    onClose()
  }

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Select Customer" size="md">
      {/* Current selection banner */}
      {selectedCustomerId && selectedName && (
        <div className="flex items-center justify-between bg-green-50 border-2 border-green-200 p-3 mb-4">
          <div className="flex items-center gap-2">
            <User className="w-4 h-4 text-green-600" />
            <span className="font-mono text-sm font-bold text-green-800">{selectedName}</span>
          </div>
          <button
            onClick={handleClear}
            className="flex items-center gap-1 px-2 py-1 border border-red-300 text-red-500
                       hover:bg-red-50 font-mono text-xs uppercase"
          >
            <XIcon className="w-3 h-3" />
            Remove
          </button>
        </div>
      )}

      {/* Search input */}
      <div className="relative mb-4">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
        <input
          type="text"
          value={query}
          onChange={e => setQuery(e.target.value)}
          placeholder="Search by name..."
          autoFocus
          className="w-full pl-10 pr-4 py-2 border-2 border-[#111] font-mono text-sm
                     focus:outline-none focus:border-[#FF5500]"
        />
      </div>

      {/* Results list */}
      <div className="max-h-64 overflow-y-auto border-2 border-[#111]">
        {isLoading && (
          <div className="flex items-center justify-center py-8">
            <div className="w-5 h-5 border-2 border-[#FF5500] border-t-transparent rounded-full animate-spin" />
          </div>
        )}

        {!isLoading && results.length === 0 && (
          <div className="flex flex-col items-center justify-center py-8 text-gray-400">
            <User className="w-8 h-8 mb-2" />
            <p className="font-mono text-xs uppercase tracking-wider">
              {query ? 'No customers found' : 'Type to search customers'}
            </p>
          </div>
        )}

        {!isLoading &&
          results.map(customer => {
            const isSelected = customer.id === selectedCustomerId
            return (
              <button
                key={customer.id}
                onClick={() => handleSelect(customer)}
                className={[
                  'w-full text-left px-4 py-3 border-b border-gray-200 last:border-b-0',
                  'hover:bg-gray-50 transition-colors flex items-center gap-3',
                  isSelected ? 'bg-orange-50 border-l-4 border-l-[#FF5500]' : '',
                ].join(' ')}
              >
                <div className="w-8 h-8 bg-[#111] text-white flex items-center justify-center font-mono text-xs font-bold shrink-0">
                  {customer.name.charAt(0).toUpperCase()}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="font-mono text-sm font-bold text-[#111] truncate">
                    {customer.name}
                  </p>
                  <p className="font-mono text-xs text-gray-500 truncate">
                    {[customer.email, customer.phone].filter(Boolean).join(' · ') || 'No contact info'}
                  </p>
                </div>
                {isSelected && (
                  <span className="font-mono text-xs text-[#FF5500] font-bold uppercase shrink-0">
                    Selected
                  </span>
                )}
              </button>
            )
          })}
      </div>
    </Modal>
  )
}
