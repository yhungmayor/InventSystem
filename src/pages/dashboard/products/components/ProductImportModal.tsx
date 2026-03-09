import { useState, useRef } from 'react'
import { Upload, FileSpreadsheet, AlertTriangle, CheckCircle2 } from 'lucide-react'
import toast from 'react-hot-toast'

import { Modal } from '@/components/common/Modal'
import { productService } from '@/services/productService'
import { categoryService } from '@/services/categoryService'
import type { Category } from '@/types'
import type { ProductFormData } from '@/lib/validations'

interface ProductImportModalProps {
  isOpen: boolean
  onClose: () => void
  onImported: () => void
}

interface ParsedRow {
  product_name: string
  product_sku: string
  category: string
  description: string
  ai_product_code: string
  is_active: string
  variant_sku: string
  price: string
  cost_price: string
  barcode: string
  weight: string
}

interface ImportResult {
  success: number
  failed: number
  errors: string[]
}

/**
 * ProductImportModal — parses an Excel/CSV file and creates products.
 *
 * Expected column format matches the export format from productsToCSVRows:
 *   product_name, product_sku, category, description, ai_product_code,
 *   is_active, variant_sku, price, cost_price, barcode, weight, attributes
 *
 * Rows with the same product_sku are grouped as variants of one product.
 * Categories are matched by name; unknown categories are left blank.
 */
export function ProductImportModal({ isOpen, onClose, onImported }: ProductImportModalProps) {
  const fileInputRef = useRef<HTMLInputElement>(null)
  const [isDragging, setIsDragging] = useState(false)
  const [parsedRows, setParsedRows] = useState<ParsedRow[]>([])
  const [fileName, setFileName] = useState('')
  const [isParsing, setIsParsing] = useState(false)
  const [isImporting, setIsImporting] = useState(false)
  const [result, setResult] = useState<ImportResult | null>(null)
  const [parseError, setParseError] = useState('')

  const parseFile = async (file: File) => {
    setIsParsing(true)
    setParseError('')
    setParsedRows([])
    setResult(null)
    setFileName(file.name)
    try {
      const { read, utils } = await import('xlsx')
      const buffer = await file.arrayBuffer()
      const wb = read(buffer)
      const ws = wb.Sheets[wb.SheetNames[0]]
      const rows = utils.sheet_to_json<ParsedRow>(ws, { defval: '' })
      if (rows.length === 0) {
        setParseError('File appears to be empty or has no data rows.')
        return
      }
      if (!rows[0].product_name || !rows[0].product_sku) {
        setParseError('Missing required columns: product_name, product_sku. Make sure the file matches the export format.')
        return
      }
      setParsedRows(rows)
    } catch (err) {
      setParseError(err instanceof Error ? err.message : 'Failed to parse file')
    } finally {
      setIsParsing(false)
    }
  }

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (file) void parseFile(file)
  }

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault()
    setIsDragging(false)
    const file = e.dataTransfer.files[0]
    if (file) void parseFile(file)
  }

  const handleImport = async () => {
    if (parsedRows.length === 0) return
    setIsImporting(true)
    const errors: string[] = []
    let success = 0
    let failed = 0

    try {
      // Load categories for name→id mapping
      const categories = await categoryService.getAll()
      const catMap = new Map<string, Category>(categories.map((c) => [c.name.toLowerCase(), c]))

      // Group rows by product_sku
      const grouped = new Map<string, ParsedRow[]>()
      for (const row of parsedRows) {
        const key = row.product_sku.trim()
        if (!key) continue
        if (!grouped.has(key)) grouped.set(key, [])
        grouped.get(key)!.push(row)
      }

      for (const [sku, rows] of grouped.entries()) {
        try {
          const first = rows[0]
          const catName = first.category?.trim().toLowerCase()
          const category = catName ? catMap.get(catName) : undefined

          const productData: ProductFormData = {
            name: first.product_name.trim(),
            sku,
            description: first.description?.trim() || null,
            category_id: category?.id ?? null,
            ai_product_code: first.ai_product_code?.trim() || null,
            image_url: null,
            is_active: first.is_active?.toString().toLowerCase() !== 'false',
            variants: rows.map((row) => ({
              sku: row.variant_sku?.trim() || `${sku}-DEFAULT`,
              price: parseFloat(row.price) || 0,
              cost_price: row.cost_price ? parseFloat(row.cost_price) : null,
              barcode: row.barcode?.trim() || null,
              weight: row.weight ? parseFloat(row.weight) : null,
              is_active: true,
              attribute_values: [],
            })),
          }

          // Check SKU availability before inserting
          const available = await productService.checkSkuAvailable(sku)
          if (!available) {
            errors.push(`SKU "${sku}" already exists — skipped`)
            failed++
            continue
          }

          await productService.create(productData)
          success++
        } catch (err) {
          errors.push(`SKU "${sku}": ${err instanceof Error ? err.message : 'Unknown error'}`)
          failed++
        }
      }

      setResult({ success, failed, errors })
      if (success > 0) {
        toast.success(`Imported ${success} product${success > 1 ? 's' : ''}`)
        onImported()
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Import failed')
    } finally {
      setIsImporting(false)
    }
  }

  const handleClose = () => {
    setParsedRows([])
    setFileName('')
    setResult(null)
    setParseError('')
    if (fileInputRef.current) fileInputRef.current.value = ''
    onClose()
  }

  // Count unique products (by product_sku)
  const uniqueProducts = new Set(parsedRows.map((r) => r.product_sku.trim())).size

  return (
    <Modal isOpen={isOpen} onClose={handleClose} title="Import Products" size="lg">
      <div className="flex flex-col gap-5">
        {/* Drop zone */}
        <div
          onDragOver={(e) => { e.preventDefault(); setIsDragging(true) }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={handleDrop}
          onClick={() => fileInputRef.current?.click()}
          className={`
            border-2 border-dashed p-10 text-center cursor-pointer transition-colors
            ${isDragging ? 'border-accent-orange bg-accent-orange/5' : 'border-gray-300 hover:border-structural hover:bg-surface'}
          `}
        >
          <input
            ref={fileInputRef}
            type="file"
            accept=".xlsx,.xls,.csv"
            onChange={handleFileChange}
            className="hidden"
          />
          {isParsing ? (
            <div className="flex flex-col items-center gap-2">
              <div className="w-8 h-8 border-2 border-structural border-t-accent-orange rounded-full animate-spin" />
              <p className="font-mono text-xs text-structural-light">Parsing file...</p>
            </div>
          ) : fileName ? (
            <div className="flex flex-col items-center gap-2">
              <FileSpreadsheet className="w-10 h-10 text-structural" />
              <p className="font-mono text-sm font-bold">{fileName}</p>
              {parsedRows.length > 0 && (
                <p className="font-mono text-xs text-structural-light">
                  {parsedRows.length} rows · {uniqueProducts} product{uniqueProducts !== 1 ? 's' : ''}
                </p>
              )}
              <p className="font-mono text-[10px] text-structural-light underline">Click to change file</p>
            </div>
          ) : (
            <div className="flex flex-col items-center gap-3">
              <Upload className="w-10 h-10 text-structural-light" />
              <div>
                <p className="font-mono text-sm font-bold uppercase">Drop file here or click to browse</p>
                <p className="font-mono text-xs text-structural-light mt-1">
                  Supports .xlsx, .xls, .csv — use Export to download a template
                </p>
              </div>
            </div>
          )}
        </div>

        {/* Parse error */}
        {parseError && (
          <div className="flex items-start gap-2 px-4 py-3 bg-red-50 border border-red-300 text-red-700">
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
            <p className="font-mono text-xs">{parseError}</p>
          </div>
        )}

        {/* Result */}
        {result && (
          <div className="flex flex-col gap-2">
            <div className="flex items-center gap-2 font-mono text-xs font-bold">
              <CheckCircle2 className="w-4 h-4 text-green-600" />
              <span className="text-green-700">{result.success} imported</span>
              {result.failed > 0 && (
                <>
                  <span className="text-structural-light">·</span>
                  <span className="text-red-600">{result.failed} failed</span>
                </>
              )}
            </div>
            {result.errors.length > 0 && (
              <div className="bg-red-50 border border-red-200 p-3 max-h-32 overflow-y-auto">
                {result.errors.map((err, i) => (
                  <p key={i} className="font-mono text-[10px] text-red-700">{err}</p>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Actions */}
        <div className="flex justify-end gap-3 pt-2">
          <button
            type="button"
            onClick={handleClose}
            className="px-4 py-2 border border-gray-300 font-mono text-xs font-bold uppercase hover:bg-surface transition-colors"
          >
            {result ? 'Close' : 'Cancel'}
          </button>
          {!result && (
            <button
              type="button"
              onClick={handleImport}
              disabled={parsedRows.length === 0 || isImporting}
              className="px-4 py-2 bg-structural text-white font-mono text-xs font-bold uppercase disabled:opacity-50 hover:bg-gray-800 transition-colors"
            >
              {isImporting ? 'Importing...' : `Import ${uniqueProducts} Product${uniqueProducts !== 1 ? 's' : ''}`}
            </button>
          )}
        </div>
      </div>
    </Modal>
  )
}
