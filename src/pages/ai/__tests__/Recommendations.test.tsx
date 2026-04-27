import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { Recommendations } from '../Recommendations'

vi.mock('@/stores/authStore', () => ({
  useAuthStore: vi.fn((selector?: (s: unknown) => unknown) => {
    const state = { profile: { tenant_id: 't1', full_name: 'Test User' } }
    return selector ? selector(state) : state
  }),
}))

vi.mock('@/services/aiService', () => ({
  aiService: {
    getProductsInAICatalog: vi.fn().mockResolvedValue([
      { id: 'p1', name: 'Widget A', aiProductCode: '85123A' },
      { id: 'p2', name: 'Widget B', aiProductCode: '22423'  },
    ]),
    runRecommendations: vi.fn().mockResolvedValue({
      product_code: '85123A',
      collaborative_filtering: {
        description: 'Products with similar purchase patterns',
        total: 2,
        recommendations: [
          { product: '22423',  similarity_score: 0.843, confidence_pct: 84.3 },
          { product: '85099B', similarity_score: 0.791, confidence_pct: 79.1 },
        ],
      },
      association_rules: {
        description: 'Products frequently bought in the same transaction',
        total: 1,
        recommendations: [
          { recommended_product: '22423', confidence_pct: 72.4, lift: 8.3, support: 0.032 },
        ],
      },
    }),
    getRecommendationHistory: vi.fn().mockResolvedValue([]),
  },
}))

function renderPage() {
  return render(<MemoryRouter><Recommendations /></MemoryRouter>)
}

describe('Recommendations', () => {
  beforeEach(() => vi.clearAllMocks())

  it('renders page title', () => {
    renderPage()
    expect(screen.getByRole('heading', { name: /recommendations/i })).toBeInTheDocument()
  })

  it('loads product options with AI codes', async () => {
    renderPage()
    await waitFor(() =>
      expect(screen.getByRole('option', { name: /Widget A/i })).toBeInTheDocument()
    )
  })

  it('shows top_n selector', () => {
    renderPage()
    expect(screen.getByRole('combobox', { name: /top n/i })).toBeInTheDocument()
  })

  it('run button is disabled when no product selected', () => {
    renderPage()
    expect(screen.getByRole('button', { name: /get recommendations/i })).toBeDisabled()
  })

  it('enables run button after product selected', async () => {
    renderPage()
    await waitFor(() => screen.getByRole('option', { name: /Widget A/i }))
    fireEvent.change(screen.getByRole('combobox', { name: /product/i }), { target: { value: 'p1' } })
    expect(screen.getByRole('button', { name: /get recommendations/i })).not.toBeDisabled()
  })

  it('fetches and shows CF recommendations', async () => {
    const { aiService } = await import('@/services/aiService')
    renderPage()
    await waitFor(() => screen.getByRole('option', { name: /Widget A/i }))
    fireEvent.change(screen.getByRole('combobox', { name: /product/i }), { target: { value: 'p1' } })
    fireEvent.click(screen.getByRole('button', { name: /get recommendations/i }))
    await waitFor(() => expect(screen.getAllByText('22423').length).toBeGreaterThan(0))
    expect(aiService.runRecommendations).toHaveBeenCalledWith('85123A', 10)
  })

  it('shows association rules column', async () => {
    renderPage()
    await waitFor(() => screen.getByRole('option', { name: /Widget A/i }))
    fireEvent.change(screen.getByRole('combobox', { name: /product/i }), { target: { value: 'p1' } })
    fireEvent.click(screen.getByRole('button', { name: /get recommendations/i }))
    await waitFor(() => expect(screen.getAllByText(/association rules/i).length).toBeGreaterThan(0))
  })

  it('shows Strong Match badge for products in both CF and rules', async () => {
    renderPage()
    await waitFor(() => screen.getByRole('option', { name: /Widget A/i }))
    fireEvent.change(screen.getByRole('combobox', { name: /product/i }), { target: { value: 'p1' } })
    fireEvent.click(screen.getByRole('button', { name: /get recommendations/i }))
    await waitFor(() => expect(screen.getAllByText(/strong match/i).length).toBeGreaterThan(0))
  })
})
