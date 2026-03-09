import { useEffect, useState, useCallback } from 'react'
import { ShieldAlert, AlertTriangle, CheckCircle, RefreshCw, ChevronDown, ChevronUp, Info } from 'lucide-react'
import toast from 'react-hot-toast'
import { aiService, type RiskCacheEntry, type ExpiryPrediction as SvcExpiryPrediction } from '@/services/aiService'
import { formatDate } from '@/lib/utils'

// ─── Types ────────────────────────────────────────────────────────────────────

interface Product {
  id: string
  name: string
  aiProductCode: string
}

interface RiskResult {
  risk_label: string
  risk_level: number
  confidence_pct: number
  confidence_low: number
  confidence_medium: number
  confidence_high: number
  explanation: string
}

interface ManualStats {
  avg_qty: number
  std_qty: number
  total_qty: number
  revenue: number
  txns: number
  days: number
  cv: number
  avg_txn_revenue: number
  days_since_last_sale: number
}

// Use service-exported types directly (camelCase fields)
type ExpiryPrediction = SvcExpiryPrediction

// ─── Info tooltip ─────────────────────────────────────────────────────────────

function InfoTooltip({ text }: { text: string }) {
  return (
    <span className="relative group inline-flex items-center ml-1 align-middle">
      <span className="w-3.5 h-3.5 rounded-full border border-gray-400 text-gray-400 text-[9px] font-bold flex items-center justify-center cursor-help leading-none select-none">
        ?
      </span>
      <span className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 w-60 bg-[#111] text-white text-[10px] font-mono leading-relaxed px-2.5 py-2 opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none z-50 whitespace-normal shadow-lg">
        {text}
      </span>
    </span>
  )
}

// ─── Risk badge ───────────────────────────────────────────────────────────────

function RiskBadge({ level, label }: { level: number; label: string }) {
  const cls =
    level === 0 ? 'bg-green-100 text-green-800'
    : level === 1 ? 'bg-yellow-100 text-yellow-800'
    : 'bg-red-100 text-red-800'
  return (
    <span className={`inline-block px-2 py-0.5 font-mono text-xs font-bold uppercase ${cls}`}>
      {label}
    </span>
  )
}

// ─── Confidence bar ───────────────────────────────────────────────────────────

function ConfidenceBar({ low, medium, high }: { low: number; medium: number; high: number }) {
  return (
    <div className="space-y-1">
      <div className="flex h-3 w-full overflow-hidden border border-[#111]">
        <div style={{ width: `${low}%` }} className="bg-green-400" title={`Low: ${low.toFixed(1)}%`} />
        <div style={{ width: `${medium}%` }} className="bg-yellow-400" title={`Medium: ${medium.toFixed(1)}%`} />
        <div style={{ width: `${high}%` }} className="bg-red-500" title={`High: ${high.toFixed(1)}%`} />
      </div>
      <div className="flex justify-between font-mono text-[10px] text-gray-500">
        <span>Low {low.toFixed(1)}%</span>
        <span>Med {medium.toFixed(1)}%</span>
        <span>High {high.toFixed(1)}%</span>
      </div>
    </div>
  )
}

// ─── Expiry kanban column ─────────────────────────────────────────────────────

function ExpiryColumn({
  title,
  items,
  headerClass,
}: {
  title: string
  items: ExpiryPrediction[]
  headerClass: string
}) {
  return (
    <div className="border-2 border-[#111] flex-1">
      <div className={`px-4 py-2 border-b-2 border-[#111] font-mono text-xs font-bold uppercase ${headerClass}`}>
        {title} ({items.length})
      </div>
      <div className="p-3 space-y-2 min-h-[120px]">
        {items.length === 0 ? (
          <p className="font-mono text-xs text-gray-400">None</p>
        ) : (
          items.map(p => (
            <div key={p.batchId} className="border border-[#111] p-2 bg-white space-y-1">
              <p className="font-mono text-xs font-bold">{p.daysUntilExpiry}d until expiry</p>
              <p className="font-mono text-[10px] text-gray-500">
                Velocity: {p.salesVelocity.toFixed(1)}/day · Remaining: {p.predictedUnitsRemaining.toFixed(0)} units
              </p>
              <p className="font-mono text-[10px] text-gray-700">{p.recommendation}</p>
            </div>
          ))
        )}
      </div>
    </div>
  )
}

// ─── Main component ───────────────────────────────────────────────────────────

// Plain-English explanations shown after a scan result
const RISK_PLAIN_ENGLISH: Record<number, { headline: string; advice: string }> = {
  0: {
    headline: 'This product is selling well.',
    advice: 'No action needed. Maintain current stock levels and keep monitoring regularly.',
  },
  1: {
    headline: 'This product shows some warning signs.',
    advice: 'Sales are slower than usual or demand is inconsistent. Consider a small promotion, review reorder quantities, or check if pricing is competitive.',
  },
  2: {
    headline: 'This product is at high risk — action required.',
    advice: 'Stock is likely sitting unsold. Options: run a discount promotion, reduce your next purchase order, return unsold units to supplier, or bundle with a fast-moving product.',
  },
}

// Tooltip descriptions for each manual stat field
const STAT_TIPS: Record<keyof ManualStats, string> = {
  avg_qty:             'Average number of units sold per transaction. A low value means customers buy in small amounts each time.',
  std_qty:             'How much the quantity per sale varies. A high number means demand is unpredictable; a low number means consistent purchases.',
  total_qty:           'Total units sold across all transactions in the analysis period.',
  revenue:             'Total revenue generated by this product in the analysis period.',
  txns:                'Number of individual sales transactions for this product.',
  days:                'Number of days covered by the analysis window. Longer periods give a more reliable picture.',
  cv:                  'Coefficient of Variation — the ratio of variability to average quantity. Above 1.0 means very erratic demand; below 0.5 means stable demand.',
  avg_txn_revenue:     'Average revenue earned per transaction. Useful for understanding customer spending patterns.',
  days_since_last_sale: 'How many days have passed since the last recorded sale. High values (e.g. 60+) are a strong risk signal — the product may be stagnant.',
}

const DEFAULT_STATS: ManualStats = {
  avg_qty: 0, std_qty: 0, total_qty: 0,
  revenue: 0, txns: 0, days: 365,
  cv: 0, avg_txn_revenue: 0, days_since_last_sale: 0,
}

export function RiskDetection() {
  const [products, setProducts]           = useState<Product[]>([])
  const [selectedProductId, setSelectedProductId] = useState('')
  const [variantId, setVariantId]         = useState<string | null>(null)
  const [mode, setMode]                   = useState<'code' | 'manual'>('code')
  const [manualStats, setManualStats]     = useState<ManualStats>(DEFAULT_STATS)
  const [statsLoading, setStatsLoading]   = useState(false)
  const [running, setRunning]             = useState(false)
  const [result, setResult]               = useState<RiskResult | null>(null)
  const [history, setHistory]             = useState<RiskCacheEntry[]>([])
  const [historyOpen, setHistoryOpen]     = useState(false)
  const [scanAllRunning, setScanAllRunning] = useState(false)
  const [scanProgress, setScanProgress]   = useState({ done: 0, total: 0 })
  const [expiryPredictions, setExpiryPredictions] = useState<ExpiryPrediction[]>([])
  const [expiryLoading, setExpiryLoading] = useState(false)

  useEffect(() => {
    aiService.getProductsWithAICode().then(rows => setProducts(rows as Product[])).catch(() => toast.error('Failed to load products'))
    aiService.getRiskHistory().then(rows => setHistory(rows)).catch(() => {})
  }, [])

  const loadStats = useCallback(async (vid: string) => {
    setStatsLoading(true)
    try {
      const stats = await aiService.computeRiskStatsFromDB(vid)
      setManualStats(stats as ManualStats)
    } catch {
      toast.error('Failed to load stats from DB')
    } finally {
      setStatsLoading(false)
    }
  }, [])

  // On product change: always fetch variantId, load stats if Mode B
  const handleProductChange = useCallback(async (productId: string) => {
    setSelectedProductId(productId)
    setResult(null)
    setVariantId(null)
    if (!productId) return
    try {
      const vid = await aiService.getDefaultVariantId(productId)
      setVariantId(vid)
      if (mode === 'manual' && vid) {
        await loadStats(vid)
      }
    } catch {
      // silently fail — variantId just stays null
    }
  }, [mode, loadStats])

  // On mode switch to manual: load stats using cached variantId (or fetch it)
  const handleModeChange = useCallback(async (newMode: 'code' | 'manual') => {
    setMode(newMode)
    setResult(null)
    if (newMode === 'manual' && selectedProductId) {
      let vid = variantId
      if (!vid) {
        vid = await aiService.getDefaultVariantId(selectedProductId).catch(() => null)
        setVariantId(vid)
      }
      if (vid) await loadStats(vid)
    }
  }, [selectedProductId, variantId, loadStats])

  const selectedProduct = products.find(p => p.id === selectedProductId)

  const handleRunScan = async () => {
    if (!selectedProductId || !selectedProduct) {
      toast.error('Select a product first')
      return
    }
    setRunning(true)
    setResult(null)
    try {
      let res: RiskResult
      if (mode === 'code') {
        res = await aiService.runRiskByCode(selectedProduct.aiProductCode) as RiskResult
      } else {
        res = await aiService.runRiskManual(manualStats) as RiskResult
      }
      setResult(res)
      const hist = await aiService.getRiskHistory()
      setHistory(hist)
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : 'Risk scan failed')
    } finally {
      setRunning(false)
    }
  }

  const handleScanAll = async () => {
    if (products.length === 0) { toast.error('No products with AI codes'); return }
    setScanAllRunning(true)
    setScanProgress({ done: 0, total: products.length })
    let done = 0
    for (const p of products) {
      try {
        await aiService.runRiskByCode(p.aiProductCode)
      } catch {
        // continue on error
      }
      done++
      setScanProgress({ done, total: products.length })
    }
    toast.success(`Scan complete: ${products.length} products scanned`)
    const hist = await aiService.getRiskHistory().catch(() => history)
    setHistory(hist)
    setScanAllRunning(false)
  }

  const handleComputeExpiry = async () => {
    setExpiryLoading(true)
    try {
      const preds = await aiService.computeExpiryPredictions()
      setExpiryPredictions(preds)
    } catch {
      toast.error('Failed to compute expiry predictions')
    } finally {
      setExpiryLoading(false)
    }
  }

  const immediate = expiryPredictions.filter(p => p.urgencyLevel === 'immediate')
  const shortTerm = expiryPredictions.filter(p => p.urgencyLevel === 'short_term')
  const longTerm  = expiryPredictions.filter(p => p.urgencyLevel === 'long_term')

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <ShieldAlert size={24} className="text-accent-orange" />
          <h1 className="font-mono text-2xl font-black uppercase tracking-widest">Risk Detection</h1>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={handleScanAll}
            disabled={scanAllRunning || products.length === 0}
            className="flex items-center gap-2 bg-[#111] text-white font-mono text-xs uppercase px-4 py-2 hover:bg-accent-orange disabled:opacity-40"
            aria-label="Scan All"
          >
            <RefreshCw size={14} className={scanAllRunning ? 'animate-spin' : ''} />
            {scanAllRunning ? `Scanning ${scanProgress.done}/${scanProgress.total}…` : 'Scan All'}
          </button>
          <InfoTooltip text="Runs a risk scan on every product that has an AI code and saves the results to history. Useful for a periodic portfolio health check." />
        </div>
      </div>

      {/* Scanner card */}
      <div className="border-2 border-[#111] shadow-[4px_4px_0px_#111] bg-white p-6 space-y-4">
        {/* Mode tabs */}
        <div className="flex border-b-2 border-[#111]">
          <button
            role="tab"
            aria-label="By Product Code"
            onClick={() => handleModeChange('code')}
            className={`font-mono text-xs uppercase px-4 py-2 border-r border-[#111] ${
              mode === 'code' ? 'bg-[#111] text-white' : 'hover:bg-gray-100'
            }`}
          >
            By Product Code
          </button>
          <button
            role="tab"
            aria-label="Manual Stats"
            onClick={() => handleModeChange('manual')}
            className={`font-mono text-xs uppercase px-4 py-2 ${
              mode === 'manual' ? 'bg-[#111] text-white' : 'hover:bg-gray-100'
            }`}
          >
            Manual Stats
          </button>
        </div>

        {/* Mode explanation banner */}
        <div className="flex items-start gap-2 bg-gray-50 border border-gray-200 px-3 py-2">
          <Info size={13} className="text-gray-400 mt-0.5 shrink-0" />
          <p className="font-mono text-[10px] text-gray-500 leading-relaxed">
            {mode === 'code'
              ? 'Quick scan — the AI pulls this product\'s real sales history from the database and classifies its stock health automatically. Best for a fast overview.'
              : 'Advanced mode — you can review and edit the sales statistics before running the scan. Auto-populated from your database when you select a product. Useful for what-if analysis.'}
          </p>
        </div>

        {/* Product selector */}
        <div>
          <label className="block font-mono text-xs uppercase tracking-widest text-gray-500 mb-1" htmlFor="risk-product-select">
            Product
          </label>
          <select
            id="risk-product-select"
            aria-label="Product"
            value={selectedProductId}
            onChange={e => handleProductChange(e.target.value)}
            className="border-2 border-[#111] font-mono text-xs px-3 py-2 bg-white focus:outline-none focus:border-accent-orange w-64"
          >
            <option value="">— Select product —</option>
            {products.map(p => (
              <option key={p.id} value={p.id}>
                {p.name} ({p.aiProductCode})
              </option>
            ))}
          </select>
        </div>

        {/* Mode B: manual stats form */}
        {mode === 'manual' && (
          <div className="grid grid-cols-3 gap-3">
            {statsLoading ? (
              <p className="col-span-3 font-mono text-xs text-gray-400">Loading stats from database…</p>
            ) : (
              (Object.keys(DEFAULT_STATS) as (keyof ManualStats)[]).map(field => (
                <div key={field}>
                  <label
                    className="flex items-center font-mono text-[10px] uppercase tracking-widest text-gray-500 mb-1"
                    htmlFor={`stat-${field}`}
                  >
                    {field.replace(/_/g, ' ')}
                    <InfoTooltip text={STAT_TIPS[field]} />
                  </label>
                  <input
                    id={`stat-${field}`}
                    aria-label={field.replace(/_/g, ' ')}
                    type="number"
                    value={manualStats[field]}
                    onChange={e => setManualStats(prev => ({ ...prev, [field]: parseFloat(e.target.value) || 0 }))}
                    className="border-2 border-[#111] font-mono text-xs px-2 py-1 w-full focus:outline-none focus:border-accent-orange"
                  />
                </div>
              ))
            )}
          </div>
        )}

        {/* Run button */}
        <button
          onClick={handleRunScan}
          disabled={running || !selectedProductId}
          className="bg-[#111] text-white font-mono text-xs uppercase px-4 py-2 hover:bg-accent-orange disabled:opacity-40"
          aria-label="Run Risk Scan"
        >
          {running ? 'Running…' : 'Run Risk Scan'}
        </button>

        {/* Result */}
        {result && (() => {
          const plain = RISK_PLAIN_ENGLISH[result.risk_level] ?? RISK_PLAIN_ENGLISH[2]
          return (
            <div className="border-2 border-[#111] p-4 space-y-3">
              {/* Badge + confidence */}
              <div className="flex items-center gap-3">
                {result.risk_level === 0
                  ? <CheckCircle size={20} className="text-green-600" />
                  : result.risk_level === 1
                    ? <AlertTriangle size={20} className="text-yellow-600" />
                    : <ShieldAlert size={20} className="text-red-600" />}
                <RiskBadge level={result.risk_level} label={result.risk_label} />
                <span className="font-mono text-xs text-gray-500 flex items-center gap-1">
                  {result.confidence_pct.toFixed(1)}% confidence
                  <InfoTooltip text="How certain the AI model is in this classification. Above 80% is high confidence. Below 50% means the model is uncertain — treat the result as a guide, not a definitive verdict." />
                </span>
              </div>

              {/* Technical explanation from API */}
              <p className="font-mono text-xs text-gray-600">{result.explanation}</p>

              {/* Plain-English interpretation */}
              <div className={`px-3 py-2 border-l-4 ${
                result.risk_level === 0 ? 'border-green-500 bg-green-50'
                : result.risk_level === 1 ? 'border-yellow-500 bg-yellow-50'
                : 'border-red-500 bg-red-50'
              }`}>
                <p className="font-mono text-xs font-bold mb-0.5">{plain.headline}</p>
                <p className="font-mono text-[10px] text-gray-600 leading-relaxed">{plain.advice}</p>
              </div>

              {/* Confidence breakdown bar */}
              <div>
                <p className="font-mono text-[10px] uppercase tracking-widest text-gray-400 mb-1 flex items-center">
                  Model confidence breakdown
                  <InfoTooltip text="The AI evaluated three possible states. The bar shows how strongly the model leaned toward each. A dominant colour means the model is sure; mixed colours mean uncertainty." />
                </p>
                <ConfidenceBar
                  low={result.confidence_low}
                  medium={result.confidence_medium}
                  high={result.confidence_high}
                />
                <div className="flex gap-4 mt-1.5">
                  <span className="font-mono text-[9px] text-gray-500 flex items-center gap-1"><span className="w-2 h-2 rounded-sm bg-green-400 inline-block" />Low risk — healthy sales</span>
                  <span className="font-mono text-[9px] text-gray-500 flex items-center gap-1"><span className="w-2 h-2 rounded-sm bg-yellow-400 inline-block" />Medium risk — declining</span>
                  <span className="font-mono text-[9px] text-gray-500 flex items-center gap-1"><span className="w-2 h-2 rounded-sm bg-red-500 inline-block" />High risk — stagnant</span>
                </div>
              </div>
            </div>
          )
        })()}
      </div>

      {/* History */}
      {history.length > 0 && (
        <div className="border-2 border-[#111]">
          <button
            onClick={() => setHistoryOpen(o => !o)}
            className="w-full flex items-center justify-between px-4 py-2 font-mono text-xs uppercase hover:bg-gray-50"
          >
            <span>Scan History ({history.length})</span>
            {historyOpen ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
          </button>
          {historyOpen && (
            <table className="w-full border-t-2 border-[#111] text-left">
              <thead className="bg-gray-50 border-b border-[#111]">
                <tr>
                  {['Product Code', 'Result', 'Confidence', 'Date'].map(h => (
                    <th key={h} className="px-3 py-2 font-mono text-[10px] uppercase tracking-widest text-gray-500">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {history.map(row => (
                  <tr key={row.id} className="border-b border-gray-100 hover:bg-gray-50">
                    <td className="px-3 py-2 font-mono text-xs">{row.aiProductCode ?? '—'}</td>
                    <td className="px-3 py-2"><RiskBadge level={row.riskLevel} label={row.riskLabel} /></td>
                    <td className="px-3 py-2 font-mono text-xs">{row.confidencePct.toFixed(1)}%</td>
                    <td className="px-3 py-2 font-mono text-xs">{formatDate(row.createdAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}

      {/* Expiry Predictions */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <h2 className="font-mono text-xl font-black uppercase tracking-widest">Expiry Predictions</h2>
            <InfoTooltip text="Analyses all inventory batches that have expiry dates. The AI estimates how many units will remain unsold when each batch expires based on current sales velocity." />
          </div>
          <button
            onClick={handleComputeExpiry}
            disabled={expiryLoading}
            className="border-2 border-[#111] font-mono text-xs uppercase px-3 py-1 hover:bg-[#111] hover:text-white disabled:opacity-40"
          >
            {expiryLoading ? 'Computing…' : 'Compute Now'}
          </button>
        </div>

        {expiryPredictions.length === 0 ? (
          <div className="border-2 border-[#111] p-8 text-center space-y-2">
            <p className="font-mono text-xs text-gray-400">
              No batch predictions yet. Click "Compute Now" to analyse inventory batches.
            </p>
            <p className="font-mono text-[10px] text-gray-300">
              Only batches with expiry dates and remaining stock are included.
            </p>
          </div>
        ) : (
          <>
            {/* Legend */}
            <div className="flex items-start gap-2 bg-gray-50 border border-gray-200 px-3 py-2">
              <Info size={13} className="text-gray-400 mt-0.5 shrink-0" />
              <p className="font-mono text-[10px] text-gray-500 leading-relaxed">
                Batches are grouped by urgency based on days until expiry and predicted remaining stock.
                {' '}<strong>Immediate</strong> = act within days.
                {' '}<strong>Short Term</strong> = plan a promotion soon.
                {' '}<strong>Long Term</strong> = monitor and recheck monthly.
              </p>
            </div>
            <div className="flex gap-4">
              <ExpiryColumn title="Immediate" items={immediate} headerClass="border-red-500 bg-red-50 text-red-800" />
              <ExpiryColumn title="Short Term" items={shortTerm} headerClass="border-yellow-500 bg-yellow-50 text-yellow-800" />
              <ExpiryColumn title="Long Term" items={longTerm} headerClass="border-green-500 bg-green-50 text-green-800" />
            </div>
          </>
        )}
      </div>
    </div>
  )
}
