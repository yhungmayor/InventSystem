import { useState, useCallback, useRef, useEffect } from 'react'
import { Search, Camera, Package } from 'lucide-react'
import { useBarcodeScanner } from '../../../hooks/useBarcodeScanner'
import { productService } from '../../../services/productService'
import { useDebounce } from '../../../hooks/useDebounce'
import { formatCurrency } from '../../../lib/utils'
import type { CartItem } from '../../../lib/validations'

interface ProductSearchProps {
  onAddItem: (item: Omit<CartItem, 'id'>) => void
  warehouseId: string
  onCameraClick: () => void
}

interface SearchResult {
  id: string
  name: string
  image_url: string | null
  category: { name: string } | null
  variants: {
    id: string
    sku: string
    price: number
    cost_price?: number
    barcode: string | null
    is_active: boolean
  }[]
  stock?: number
}

export function ProductSearch({ onAddItem, warehouseId, onCameraClick }: ProductSearchProps) {
  const [query, setQuery] = useState('')
  const [results, setResults] = useState<SearchResult[]>([])
  const [isLoading, setIsLoading] = useState(false)
  const [selectedCategory, _setSelectedCategory] = useState<string | null>(null)
  const searchInputRef = useRef<HTMLInputElement>(null)

  const debouncedQuery = useDebounce(query, 300)

  useEffect(() => {
    if (!debouncedQuery && !selectedCategory) {
      setResults([])
      return
    }
    setIsLoading(true)
    productService.getList({
      page: 0,
      pageSize: 20,
      search: debouncedQuery,
      categoryId: selectedCategory ?? undefined,
      isActive: true,
      sortBy: 'name',
      sortDesc: false,
    })
      .then(({ data }) => setResults(data as unknown as SearchResult[]))
      .catch(() => setResults([]))
      .finally(() => setIsLoading(false))
  }, [debouncedQuery, selectedCategory])

  const lookupByBarcode = useCallback(async (barcode: string) => {
    const { data } = await productService.getList({
      page: 1, pageSize: 1, search: barcode,
      sortBy: 'name', sortDesc: false,
    })
    if (data.length > 0) {
      const product = data[0] as unknown as SearchResult
      const variant = product.variants?.[0]
      if (variant) {
        addToCart(product, variant)
      }
    }
  }, [warehouseId])

  useBarcodeScanner({ onScan: lookupByBarcode })

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.key === 'F1') {
        e.preventDefault()
        searchInputRef.current?.focus()
      }
    }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [])

  function addToCart(
    product: SearchResult,
    variant: SearchResult['variants'][0]
  ) {
    onAddItem({
      variantId: variant.id,
      productId: product.id,
      productName: product.name,
      variantSku: variant.sku,
      variantLabel: variant.sku,
      price: variant.price,
      costPrice: variant.cost_price,
      quantity: 1,
      discount: 0,
      maxStock: product.stock ?? 9999,
      imageUrl: product.image_url ?? undefined,
    })
    setQuery('')
    setResults([])
  }

  return (
    <div className="flex flex-col h-full bg-gray-50 border-r border-gray-200">
      <div className="px-3 py-2 border-b border-gray-200 bg-white">
        <p className="text-[10px] font-medium text-gray-400 uppercase tracking-wider mb-1.5">
          Product Search
        </p>
        <div className="flex gap-1.5">
          <div className="relative flex-1">
            <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-gray-400" />
            <input
              ref={searchInputRef}
              type="text"
              value={query}
              onChange={e => setQuery(e.target.value)}
              placeholder="Search by name, SKU, barcode... (F1)"
              className="w-full pl-8 pr-3 py-1.5 bg-gray-50 border border-gray-200 rounded text-xs
                         focus:outline-none focus:border-gray-400 placeholder:text-gray-400"
            />
          </div>
          <button
            onClick={onCameraClick}
            aria-label="Camera scanner"
            className="px-2 py-1.5 border border-gray-200 rounded text-gray-400 hover:text-gray-600
                       hover:border-gray-300 transition-colors"
          >
            <Camera className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-2">
        {isLoading && (
          <div className="flex items-center justify-center py-8">
            <div className="w-5 h-5 border-2 border-gray-300 border-t-transparent rounded-full animate-spin" />
          </div>
        )}

        {!isLoading && results.length === 0 && query && (
          <div className="flex flex-col items-center justify-center py-10 text-gray-300">
            <Package className="w-8 h-8 mb-1.5" />
            <p className="text-xs">No products found</p>
          </div>
        )}

        {!isLoading && results.length === 0 && !query && (
          <div className="flex flex-col items-center justify-center py-10 text-gray-300">
            <Search className="w-8 h-8 mb-1.5" />
            <p className="text-xs">Search or scan a product</p>
          </div>
        )}

        <div className="grid grid-cols-2 gap-1.5">
          {results.map(product => {
            const variant = product.variants?.[0]
            if (!variant) return null
            const outOfStock = (product.stock ?? 1) <= 0

            return (
              <button
                key={`${product.id}-${variant.id}`}
                onClick={() => !outOfStock && addToCart(product, variant)}
                disabled={outOfStock}
                className={[
                  'text-left p-2 border border-gray-200 bg-white rounded-lg',
                  'hover:border-gray-300 hover:shadow-sm',
                  'transition-all duration-100',
                  outOfStock ? 'opacity-40 cursor-not-allowed' : 'cursor-pointer',
                ].join(' ')}
              >
                {product.image_url ? (
                  <img
                    src={product.image_url}
                    alt={product.name}
                    className="w-full h-12 object-cover mb-1.5 rounded border border-gray-100"
                  />
                ) : (
                  <div className="w-full h-12 bg-gray-50 flex items-center justify-center mb-1.5 rounded border border-gray-100">
                    <Package className="w-4 h-4 text-gray-300" />
                  </div>
                )}
                <p className="font-medium text-gray-800 text-[11px] leading-tight truncate">
                  {product.name}
                </p>
                <p className="text-[10px] text-gray-400 truncate">{variant.sku}</p>
                <div className="flex justify-between items-center mt-0.5">
                  <p className="text-xs font-semibold text-gray-800">
                    {formatCurrency(variant.price)}
                  </p>
                  {outOfStock && (
                    <span className="text-[10px] text-red-400 font-medium">Out</span>
                  )}
                </div>
              </button>
            )
          })}
        </div>
      </div>
    </div>
  )
}
