import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import { MemoryRouter, Routes, Route } from 'react-router-dom'
import { PermissionRoute } from '../PermissionRoute'

vi.mock('../../../hooks/usePermissions', () => ({
  usePermissions: vi.fn(),
}))

import { usePermissions } from '../../../hooks/usePermissions'

function setup(hasPermission: boolean) {
  vi.mocked(usePermissions).mockReturnValue({
    hasPermission: () => hasPermission,
    permissions: hasPermission ? ['products.view'] : [],
  })

  return render(
    <MemoryRouter initialEntries={['/products']}>
      <Routes>
        <Route element={<PermissionRoute permission="products.view" />}>
          <Route path="/products" element={<div>Products Page</div>} />
        </Route>
        <Route path="/dashboard/access-denied" element={<div>Access Denied Page</div>} />
      </Routes>
    </MemoryRouter>
  )
}

describe('PermissionRoute', () => {
  it('renders children when user has permission', () => {
    setup(true)
    expect(screen.getByText('Products Page')).toBeTruthy()
  })

  it('redirects to access-denied when user lacks permission', () => {
    setup(false)
    expect(screen.queryByText('Products Page')).toBeNull()
    expect(screen.getByText('Access Denied Page')).toBeTruthy()
  })
})
