import { useEffect, useState } from 'react'
import { Lightbulb, Star, ChevronDown, ChevronUp, Info } from 'lucide-react'
import toast from 'react-hot-toast'
import { aiService, type RecommendationCacheEntry } from '@/services/aiService'
import { formatDate } from '@/lib/utils'
import aiCatalog from '@/data/aiCatalog.json'

// Built once at module load. O(1) lookups for code → description.
const CATALOG_NAMES = new Map<string, string>(
  (aiCatalog as { code: string; description: string | null }[])
    .filter(e => e.description)
    .map(e => [e.code, e.description as string])
)
const nameFor = (code: string): string | null => CATALOG_NAMES.get(code) ?? null

// ─── Types ────────────────────────────────────────────────────────────────────

interface Product {
  id: string
  name: string
  aiProductCode: string
}

interface CFRec {
  product: string
  similarity_score: number
  confidence_pct: number
}

interface RulesRec {
  recommended_product: string
  confidence_pct: number
  lift: number
  support: number
}

interface RecsResult {
  product_code: string
  collaborative_filtering: {
    description: string
    total: number
    recommendations: CFRec[]
  }
  association_rules: {
    description: string
    total: number
    recommendations: RulesRec[]
  }
}

// Use service-exported type directly (camelCase fields)
type HistoryRow = RecommendationCacheEntry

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

// ─── Sub-components ────────────────────────────────────────────────────────────

function StrongMatchBadge() {
  return (
    <span className="inline-flex items-center gap-1 bg-accent-orange text-white font-mono text-[10px] font-bold uppercase px-2 py-0.5">
      <Star size={10} />
      Strong Match
    </span>
  )
}

function CFColumn({ recs, strongCodes }: { recs: CFRec[]; strongCodes: Set<string> }) {
  return (
    <div className="flex-1 border-2 border-[#111]">
      <div className="px-4 py-2 border-b-2 border-[#111] bg-gray-50">
        <p className="font-mono text-xs font-bold uppercase flex items-center">
          Collaborative Filtering ({recs.length})
          <InfoTooltip text="Finds products that are bought by the same customers. If many customers who buy Product A also buy Product B, they are considered similar. Great for cross-sell and 'customers also bought' displays." />
        </p>
      </div>
      <div className="divide-y divide-gray-100">
        {recs.map(r => (
          <div key={r.product} className="px-4 py-3 flex items-center justify-between gap-2">
            <div className="space-y-1 min-w-0 flex-1">
              <p className="font-mono text-sm">
                <span className="font-bold">{r.product}</span>
                {nameFor(r.product) && (
                  <span className="text-gray-600"> — {nameFor(r.product)}</span>
                )}
              </p>
              <p className="font-mono text-[10px] text-gray-500 flex items-center flex-wrap gap-x-2">
                <span className="flex items-center">
                  Similarity: {(r.similarity_score * 100).toFixed(1)}%
                  <InfoTooltip text="How closely this product's purchase pattern matches the selected product. 100% = identical buying behaviour, 0% = no overlap." />
                </span>
                <span>·</span>
                <span className="flex items-center">
                  Confidence: {r.confidence_pct.toFixed(1)}%
                  <InfoTooltip text="How reliably this product co-occurs in the same customer's purchase history. Higher means a more dependable recommendation." />
                </span>
              </p>
            </div>
            {strongCodes.has(r.product) && <StrongMatchBadge />}
          </div>
        ))}
      </div>
    </div>
  )
}

function RulesColumn({ recs, strongCodes }: { recs: RulesRec[]; strongCodes: Set<string> }) {
  return (
    <div className="flex-1 border-2 border-[#111]">
      <div className="px-4 py-2 border-b-2 border-[#111] bg-gray-50">
        <p className="font-mono text-xs font-bold uppercase flex items-center">
          Association Rules ({recs.length})
          <InfoTooltip text="Finds products frequently purchased in the same transaction (basket analysis). If customers often buy Product A and Product B together in one order, they form an association rule. Great for bundle promotions." />
        </p>
      </div>
      <div className="divide-y divide-gray-100">
        {recs.map(r => (
          <div key={r.recommended_product} className="px-4 py-3 flex items-center justify-between gap-2">
            <div className="space-y-1 min-w-0 flex-1">
              <p className="font-mono text-sm">
                <span className="font-bold">{r.recommended_product}</span>
                {nameFor(r.recommended_product) && (
                  <span className="text-gray-600"> — {nameFor(r.recommended_product)}</span>
                )}
              </p>
              <p className="font-mono text-[10px] text-gray-500 flex items-center flex-wrap gap-x-2">
                <span className="flex items-center">
                  Confidence: {r.confidence_pct.toFixed(1)}%
                  <InfoTooltip text="Out of all transactions containing the selected product, what percentage also contained this product. 72% means 72 in every 100 customers who bought the selected item also bought this one." />
                </span>
                <span>·</span>
                <span className="flex items-center">
                  Lift: {r.lift.toFixed(1)}x
                  <InfoTooltip text="How much more likely customers are to buy this product when they buy the selected one, compared to buying it randomly. Lift > 1 = genuine association. Lift 8x means 8 times more likely — a very strong link." />
                </span>
                <span>·</span>
                <span className="flex items-center">
                  Support: {(r.support * 100).toFixed(1)}%
                  <InfoTooltip text="The percentage of all transactions that contained both products together. Low support (e.g. 1%) means the rule is rare but may still be strong. High support means the pattern is very common." />
                </span>
              </p>
            </div>
            {strongCodes.has(r.recommended_product) && <StrongMatchBadge />}
          </div>
        ))}
      </div>
    </div>
  )
}

// ─── Main component ───────────────────────────────────────────────────────────

const TOP_N_OPTIONS = [5, 10, 15, 20]

export function Recommendations() {
  const [products, setProducts]           = useState<Product[]>([])
  const [selectedProductId, setSelectedProductId] = useState('')
  const [topN, setTopN]                   = useState(10)
  const [running, setRunning]             = useState(false)
  const [result, setResult]               = useState<RecsResult | null>(null)
  const [history, setHistory]             = useState<HistoryRow[]>([])
  const [historyOpen, setHistoryOpen]     = useState(false)

  useEffect(() => {
    aiService.getProductsInAICatalog().then(rows => setProducts(rows as Product[])).catch(() => toast.error('Failed to load products'))
    aiService.getRecommendationHistory().then(rows => setHistory(rows)).catch(() => {})
  }, [])

  const selectedProduct = products.find(p => p.id === selectedProductId)

  const handleRun = async () => {
    if (!selectedProduct) { toast.error('Select a product first'); return }
    setRunning(true)
    setResult(null)
    try {
      const res = await aiService.runRecommendations(selectedProduct.aiProductCode, topN) as RecsResult
      setResult(res)
      const hist = await aiService.getRecommendationHistory()
      setHistory(hist)
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : 'Recommendations failed')
    } finally {
      setRunning(false)
    }
  }

  // Products in both CF and Rules lists are "Strong Matches"
  const strongCodes: Set<string> = result
    ? (() => {
        const cfCodes   = new Set(result.collaborative_filtering.recommendations.map(r => r.product))
        const rulesCodes = new Set(result.association_rules.recommendations.map(r => r.recommended_product))
        return new Set([...cfCodes].filter(c => rulesCodes.has(c)))
      })()
    : new Set()

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex items-center gap-3">
        <Lightbulb size={24} className="text-accent-orange" />
        <h1 className="font-mono text-2xl font-black uppercase tracking-widest">Recommendations</h1>
      </div>

      {/* Controls */}
      <div className="border-2 border-[#111] shadow-[4px_4px_0px_#111] bg-white p-6 space-y-4">
        <div className="flex gap-4 items-end flex-wrap">
          {/* Product selector */}
          <div>
            <label className="flex items-center gap-1.5 font-mono text-xs uppercase tracking-widest text-gray-500 mb-1" htmlFor="rec-product-select">
              Product
              <span className="relative group inline-flex items-center">
                <span className="w-3.5 h-3.5 rounded-full border border-gray-400 text-gray-400 text-[9px] font-bold flex items-center justify-center cursor-help leading-none select-none">
                  ?
                </span>
                <span className="absolute left-5 top-1/2 -translate-y-1/2 w-72 bg-[#111] text-white text-[10px] font-mono leading-relaxed px-3 py-2 opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none z-50 whitespace-normal shadow-lg normal-case tracking-normal">
                  Only products mapped to one of the AI model's 3,664 trained catalog codes appear here, so every recommendation is based on real purchase data — not a guess. <b>If a product isn't in this list,</b> it has no catalog match. Edit the product and use "AI Catalog Match" to pick a trained item that fits, then it will appear here. Sales Forecast and Risk Detection still work for every product without this step.
                </span>
              </span>
            </label>
            <select
              id="rec-product-select"
              aria-label="Product"
              value={selectedProductId}
              onChange={e => { setSelectedProductId(e.target.value); setResult(null) }}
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

          {/* Top N selector */}
          <div>
            <label className="block font-mono text-xs uppercase tracking-widest text-gray-500 mb-1" htmlFor="top-n-select">
              Top N
            </label>
            <select
              id="top-n-select"
              aria-label="Top N"
              value={topN}
              onChange={e => setTopN(parseInt(e.target.value))}
              className="border-2 border-[#111] font-mono text-xs px-3 py-2 bg-white focus:outline-none focus:border-accent-orange"
            >
              {TOP_N_OPTIONS.map(n => (
                <option key={n} value={n}>{n} results</option>
              ))}
            </select>
          </div>

          {/* Run button */}
          <button
            onClick={handleRun}
            disabled={running || !selectedProductId}
            className="bg-[#111] text-white font-mono text-xs uppercase px-4 py-2 hover:bg-accent-orange disabled:opacity-40"
            aria-label="Get Recommendations"
          >
            {running ? 'Fetching…' : 'Get Recommendations'}
          </button>
        </div>

        {/* Strong match legend */}
        {result && strongCodes.size > 0 && (
          <p className="font-mono text-xs text-gray-500">
            <Star size={10} className="inline mr-1 text-accent-orange" />
            <strong>Strong Match</strong> = appears in both CF and Association Rules
          </p>
        )}
      </div>

      {/* Results: two-column layout */}
      {result && (
        <div className="space-y-3">
          {/* How to act callout */}
          <div className="flex items-start gap-2 bg-amber-50 border border-amber-200 px-4 py-3">
            <Info size={14} className="text-amber-500 mt-0.5 shrink-0" />
            <div className="space-y-1">
              <p className="font-mono text-xs font-bold text-amber-800">How to use these results</p>
              <p className="font-mono text-[10px] text-amber-700 leading-relaxed">
                Products marked <strong>Strong Match</strong> appear in both columns — these are your highest-confidence
                cross-sell opportunities. Consider bundling them, placing them near each other on shelves,
                or offering a combined discount. Use the CF column for personalised "customers also bought"
                suggestions and the Rules column for basket promotions.
              </p>
            </div>
          </div>
          <div className="flex gap-4">
            <CFColumn recs={result.collaborative_filtering.recommendations} strongCodes={strongCodes} />
            <RulesColumn recs={result.association_rules.recommendations} strongCodes={strongCodes} />
          </div>
        </div>
      )}

      {/* History */}
      {history.length > 0 && (
        <div className="border-2 border-[#111]">
          <button
            onClick={() => setHistoryOpen(o => !o)}
            className="w-full flex items-center justify-between px-4 py-2 font-mono text-xs uppercase hover:bg-gray-50"
          >
            <span>History ({history.length})</span>
            {historyOpen ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
          </button>
          {historyOpen && (
            <table className="w-full border-t-2 border-[#111] text-left">
              <thead className="bg-gray-50 border-b border-[#111]">
                <tr>
                  {['Product Code', 'CF Results', 'Rules Results', 'Date'].map(h => (
                    <th key={h} className="px-3 py-2 font-mono text-[10px] uppercase tracking-widest text-gray-500">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {history.map(row => (
                  <tr key={row.id} className="border-b border-gray-100 hover:bg-gray-50">
                    <td className="px-3 py-2 font-mono text-xs font-bold">{row.aiProductCode}</td>
                    <td className="px-3 py-2 font-mono text-xs">{row.cfTotal} products</td>
                    <td className="px-3 py-2 font-mono text-xs">{row.rulesTotal} rules</td>
                    <td className="px-3 py-2 font-mono text-xs">{formatDate(row.createdAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}
    </div>
  )
}
