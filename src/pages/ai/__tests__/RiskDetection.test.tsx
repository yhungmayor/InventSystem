import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { RiskDetection } from '../RiskDetection'

vi.mock('@/stores/authStore', () => ({
  useAuthStore: vi.fn((selector?: (s: unknown) => unknown) => {
    const state = { profile: { tenant_id: 't1', full_name: 'Test User' } }
    return selector ? selector(state) : state
  }),
}))

vi.mock('@/services/aiService', () => ({
  aiService: {
    getProductsWithAICode: vi.fn().mockResolvedValue([
      { id: 'p1', name: 'Widget A', aiProductCode: '85123A' },
      { id: 'p2', name: 'Widget B', aiProductCode: '22423'  },
    ]),
    getDefaultVariantId: vi.fn().mockResolvedValue('v1'),
    runRiskByCode: vi.fn().mockResolvedValue({
      risk_label: 'High Risk',
      risk_level: 2 as const,
      confidence_pct: 87.3,
      confidence_low: 4.2,
      confidence_medium: 8.5,
      confidence_high: 87.3,
      explanation: 'High Risk (87.3% confidence): no sales in 94 days (stale stock)',
    }),
    computeRiskStatsFromDB: vi.fn().mockResolvedValue({
      avg_qty: 10, std_qty: 5, total_qty: 500,
      revenue: 1500, txns: 50, days: 365,
      cv: 0.5, avg_txn_revenue: 30, days_since_last_sale: 14,
    }),
    runRiskManual: vi.fn().mockResolvedValue({
      risk_label: 'Low Risk',
      risk_level: 0 as const,
      confidence_pct: 92.1,
      confidence_low: 92.1,
      confidence_medium: 5.0,
      confidence_high: 2.9,
      explanation: 'Low Risk (92.1% confidence): healthy sales pattern',
    }),
    getRiskHistory: vi.fn().mockResolvedValue([]),
    computeExpiryPredictions: vi.fn().mockResolvedValue([]),
  },
}))

function renderPage() {
  return render(<MemoryRouter><RiskDetection /></MemoryRouter>)
}

describe('RiskDetection', () => {
  beforeEach(() => vi.clearAllMocks())

  it('renders page title', () => {
    renderPage()
    expect(screen.getByText(/risk detection/i)).toBeInTheDocument()
  })

  it('loads and shows product options in selector', async () => {
    renderPage()
    await waitFor(() =>
      expect(screen.getByRole('option', { name: /Widget A/i })).toBeInTheDocument()
    )
  })

  it('shows Mode A tab by default', () => {
    renderPage()
    expect(screen.getByRole('tab', { name: /by product code/i })).toBeInTheDocument()
  })

  it('switches to Mode B tab', async () => {
    renderPage()
    await waitFor(() => screen.getByRole('option', { name: /Widget A/i }))
    fireEvent.click(screen.getByRole('tab', { name: /manual stats/i }))
    expect(screen.getByLabelText(/avg qty/i)).toBeInTheDocument()
  })

  it('runs Mode A risk scan and shows result', async () => {
    const { aiService } = await import('@/services/aiService')
    renderPage()
    await waitFor(() => screen.getByRole('option', { name: /Widget A/i }))
    fireEvent.change(screen.getByRole('combobox', { name: /product/i }), { target: { value: 'p1' } })
    fireEvent.click(screen.getByRole('button', { name: /run risk scan/i }))
    await waitFor(() => expect(screen.getByText('High Risk')).toBeInTheDocument())
    expect(aiService.runRiskByCode).toHaveBeenCalledWith('85123A')
  })

  it('auto-populates stats from DB in Mode B when product selected', async () => {
    const { aiService } = await import('@/services/aiService')
    renderPage()
    await waitFor(() => screen.getByRole('option', { name: /Widget A/i }))
    fireEvent.click(screen.getByRole('tab', { name: /manual stats/i }))
    fireEvent.change(screen.getByRole('combobox', { name: /product/i }), { target: { value: 'p1' } })
    await waitFor(() => expect(aiService.computeRiskStatsFromDB).toHaveBeenCalledWith('v1'))
  })

  it('shows expiry predictions section', () => {
    renderPage()
    expect(screen.getByText(/expiry predictions/i)).toBeInTheDocument()
  })

  it('shows scan all button', () => {
    renderPage()
    expect(screen.getByRole('button', { name: /scan all/i })).toBeInTheDocument()
  })
})
