import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { SalesForecast } from '../SalesForecast'

// Mock recharts to avoid rendering errors
vi.mock('recharts', () => ({
  ResponsiveContainer: ({ children }: any) => <div>{children}</div>,
  LineChart: ({ children }: any) => <div data-testid="line-chart">{children}</div>,
  Line: () => null, XAxis: () => null, YAxis: () => null,
  CartesianGrid: () => null, Tooltip: () => null, ReferenceLine: () => null,
}))

vi.mock('@/services/aiService', () => ({
  aiService: {
    getProductsWithAICode: vi.fn().mockResolvedValue([
      { id: 'p1', name: 'Widget A', aiProductCode: '85123A' },
      { id: 'p2', name: 'Widget B', aiProductCode: '22423' },
    ]),
    getDefaultVariantId: vi.fn().mockResolvedValue('v1'),
    computeLagRollValues: vi.fn().mockResolvedValue({
      lag_1: 50, lag_7: 45, lag_14: 42, lag_30: 38,
      roll_7: 47, roll_30: 43, day_of_week: 1, month: 3, is_weekend: 0,
    }),
    runForecast: vi.fn().mockResolvedValue({
      horizon_days: 30,
      predictions: Array(30).fill(45),
      total_units: 1350,
      daily_average: 45.0,
      peak_day: 10,
      peak_value: 67.3,
      summary: 'Over 30 days: 1350 total units (avg 45/day).',
    }),
    saveForecastCache: vi.fn().mockResolvedValue(undefined),
    getForecastHistory: vi.fn().mockResolvedValue([]),
  },
}))

vi.mock('@/services/warehouseService', () => ({
  warehouseService: {
    getAll: vi.fn().mockResolvedValue([
      { id: 'wh-1', name: 'Main Store', is_default: true, is_active: true },
    ]),
    getAccessible: vi.fn().mockResolvedValue([
      { id: 'wh-1', name: 'Main Store', is_default: true, is_active: true },
    ]),
  },
}))

describe('SalesForecast', () => {
  beforeEach(() => vi.clearAllMocks())

  it('renders page title', () => {
    render(<MemoryRouter><SalesForecast /></MemoryRouter>)
    expect(screen.getByRole('heading', { name: /sales forecast/i })).toBeInTheDocument()
  })

  it('loads products with AI codes on mount', async () => {
    render(<MemoryRouter><SalesForecast /></MemoryRouter>)
    expect(await screen.findByText('Widget A')).toBeInTheDocument()
  })

  it('shows horizon buttons 7 / 30 / 90', async () => {
    render(<MemoryRouter><SalesForecast /></MemoryRouter>)
    await screen.findByText('Widget A')
    expect(screen.getByRole('button', { name: /7 days/i })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /30 days/i })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /90 days/i })).toBeInTheDocument()
  })

  it('Run Forecast button is disabled until a product is selected', async () => {
    render(<MemoryRouter><SalesForecast /></MemoryRouter>)
    await screen.findByText('Widget A')
    expect(screen.getByRole('button', { name: /run forecast/i })).toBeDisabled()
  })

  it('auto-loads lag/roll values when a product is selected', async () => {
    render(<MemoryRouter><SalesForecast /></MemoryRouter>)
    await screen.findByText('Widget A')

    fireEvent.change(screen.getByRole('combobox', { name: /product/i }), {
      target: { value: 'p1' },
    })

    await waitFor(() => {
      expect(screen.getByDisplayValue('50')).toBeInTheDocument() // lag_1
    })
  })

  it('shows KPI cards after running forecast', async () => {
    render(<MemoryRouter><SalesForecast /></MemoryRouter>)
    await screen.findByText('Widget A')

    fireEvent.change(screen.getByRole('combobox', { name: /product/i }), {
      target: { value: 'p1' },
    })
    await waitFor(() => screen.getByDisplayValue('50'))

    fireEvent.click(screen.getByRole('button', { name: /run forecast/i }))

    expect(await screen.findByText('1,350')).toBeInTheDocument() // total_units formatted
    expect(await screen.findByText('45.0')).toBeInTheDocument()   // daily_average
  })

  it('shows forecast history section', async () => {
    render(<MemoryRouter><SalesForecast /></MemoryRouter>)
    expect(await screen.findByText(/forecast history/i)).toBeInTheDocument()
  })
})
