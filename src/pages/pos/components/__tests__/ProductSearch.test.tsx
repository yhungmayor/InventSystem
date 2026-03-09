import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { ProductSearch } from '../ProductSearch'

vi.mock('../../../../hooks/useBarcodeScanner', () => ({
  useBarcodeScanner: vi.fn(),
}))

vi.mock('../../../../services/productService', () => ({
  productService: {
    getList: vi.fn().mockResolvedValue({
      data: [
        {
          id: 'p1', name: 'Milk', sku: 'MILK-2L', image_url: null, is_active: true,
          category: null,
          variants: [{
            id: 'v1', sku: 'MILK-2L', price: 1.99, barcode: '5000169038030', is_active: true,
          }],
        },
      ],
      total: 1,
    }),
  },
}))

describe('ProductSearch', () => {
  const onAddItem = vi.fn()

  beforeEach(() => vi.clearAllMocks())

  it('renders search input and scanner button', () => {
    render(<ProductSearch onAddItem={onAddItem} warehouseId="w1" onCameraClick={vi.fn()} />)
    expect(screen.getByPlaceholderText(/search/i)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /camera/i })).toBeInTheDocument()
  })

  it('shows product results after typing', async () => {
    render(<ProductSearch onAddItem={onAddItem} warehouseId="w1" onCameraClick={vi.fn()} />)
    const input = screen.getByPlaceholderText(/search/i)
    await userEvent.type(input, 'Milk')
    await waitFor(() => {
      expect(screen.getByText('Milk')).toBeInTheDocument()
    })
  })

  it('calls onAddItem when a product card is clicked', async () => {
    render(<ProductSearch onAddItem={onAddItem} warehouseId="w1" onCameraClick={vi.fn()} />)
    const input = screen.getByPlaceholderText(/search/i)
    await userEvent.type(input, 'Milk')
    await waitFor(() => screen.getByText('Milk'))
    fireEvent.click(screen.getByText('Milk'))
    expect(onAddItem).toHaveBeenCalledWith(expect.objectContaining({
      productName: 'Milk',
      variantSku: 'MILK-2L',
    }))
  })
})
