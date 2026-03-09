import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { CreditNotes } from '../CreditNotes'

vi.mock('@/hooks/usePermissions', () => ({
  usePermissions: () => ({ hasPermission: () => true }),
}))

vi.mock('@/services/documentService', () => ({
  documentService: {
    getCreditNoteList: vi.fn().mockResolvedValue({
      data: [
        {
          id: 'cn-1',
          cn_number: 'CN-202603-0001',
          amount: 50,
          reason: 'Damaged goods',
          status: 'issued',
          created_at: '2026-03-09T10:00:00Z',
          customers: { id: 'c1', name: 'Alice Smith' },
          profiles: { full_name: 'Admin' },
          return_id: null,
          applied_to_sale_id: null,
          sales: null,
        },
      ],
      total: 1,
    }),
    getCustomers: vi.fn().mockResolvedValue([{ id: 'c1', name: 'Alice Smith', is_active: true }]),
    issueCreditNote: vi.fn().mockResolvedValue({ id: 'cn-2', cn_number: 'CN-202603-0002' }),
    applyCreditNote: vi.fn().mockResolvedValue(undefined),
    voidCreditNote: vi.fn().mockResolvedValue(undefined),
  },
}))

describe('CreditNotes', () => {
  it('renders page title', () => {
    render(<MemoryRouter><CreditNotes /></MemoryRouter>)
    expect(screen.getByRole('heading', { name: /credit notes/i })).toBeInTheDocument()
  })

  it('shows CN number after load', async () => {
    render(<MemoryRouter><CreditNotes /></MemoryRouter>)
    expect(await screen.findByText('CN-202603-0001')).toBeInTheDocument()
  })

  it('shows customer name', async () => {
    render(<MemoryRouter><CreditNotes /></MemoryRouter>)
    expect(await screen.findByText('Alice Smith')).toBeInTheDocument()
  })

  it('shows amount', async () => {
    render(<MemoryRouter><CreditNotes /></MemoryRouter>)
    expect(await screen.findByText('£50.00')).toBeInTheDocument()
  })

  it('shows Issue Credit Note button', () => {
    render(<MemoryRouter><CreditNotes /></MemoryRouter>)
    expect(screen.getByRole('button', { name: /issue credit note/i })).toBeInTheDocument()
  })
})
