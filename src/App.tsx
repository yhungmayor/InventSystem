import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import { Toaster } from 'react-hot-toast'
import { AuthProvider } from '@/components/providers/AuthProvider'
import PublicLayout from '@/components/layout/PublicLayout'
import DashboardLayout from '@/components/layout/DashboardLayout'
import { PermissionRoute } from '@/components/common/PermissionRoute'
import AccessDenied from '@/pages/AccessDenied'

// Public pages
import Landing from '@/pages/Landing'
import Features from '@/pages/Features'
import Auth from '@/pages/Auth'
import VerifyEmail from '@/pages/VerifyEmail'
import Onboarding from '@/pages/Onboarding'

// Dashboard pages
import DashboardHome from '@/pages/dashboard/DashboardHome'

// Product & Category pages (Phase 2)
import ProductList from '@/pages/dashboard/products/ProductList'
import ProductForm from '@/pages/dashboard/products/ProductForm'
import ProductDetail from '@/pages/dashboard/products/ProductDetail'
import CategorySettings from '@/pages/dashboard/settings/CategorySettings'

// Inventory pages (Phase 3)
import WarehouseSettings from '@/pages/dashboard/settings/WarehouseSettings'
import StockLevels from '@/pages/dashboard/inventory/StockLevels'
import BatchList from '@/pages/dashboard/inventory/BatchList'
import StockMovements from '@/pages/dashboard/inventory/StockMovements'

// POS & Sales pages (Phase 4)
import { POSTerminal } from '@/pages/pos/POSTerminal'
import { SalesHistory } from '@/pages/sales/SalesHistory'
import { SaleDetail } from '@/pages/sales/SaleDetail'

// Documents — Phase 5
import { PurchaseOrders } from '@/pages/documents/PurchaseOrders'
import { PurchaseOrderForm } from '@/pages/documents/PurchaseOrderForm'
import { ReceivePOPage } from '@/pages/documents/ReceivePOPage'
import { Quotations } from '@/pages/documents/Quotations'
import { QuotationForm } from '@/pages/documents/QuotationForm'
import { CreditNotes } from '@/pages/documents/CreditNotes'

// Customer pages (Phase 6A)
import { CustomerList } from '@/pages/customers/CustomerList'

// Supplier pages (Phase 6B)
import { SupplierList } from '@/pages/suppliers/SupplierList'

// AI pages (Phase 7)
import { SalesForecast } from '@/pages/ai/SalesForecast'
import { RiskDetection } from '@/pages/ai/RiskDetection'
import { Recommendations } from '@/pages/ai/Recommendations'

// Reports pages (Phase 8)
import ReportsDashboard from '@/pages/dashboard/reports/ReportsDashboard'
import AuditLog from '@/pages/dashboard/reports/AuditLog'

// Settings pages (Phase 9)
import GeneralSettings from '@/pages/dashboard/settings/GeneralSettings'
import UserManagement from '@/pages/dashboard/settings/UserManagement'
import RoleManagement from '@/pages/dashboard/settings/RoleManagement'


function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          {/* Public routes */}
          <Route element={<PublicLayout />}>
            <Route index element={<Landing />} />
            <Route path="features" element={<Features />} />
            <Route path="auth" element={<Auth />} />
          </Route>

          {/* Standalone public routes (no navbar/footer) */}
          <Route path="verify-email" element={<VerifyEmail />} />
          <Route path="onboarding" element={<Onboarding />} />

          {/* POS — standalone full-screen kiosk (auth-gated internally) */}
          <Route path="pos" element={<POSTerminal />} />

          {/* Dashboard routes (auth-gated via DashboardLayout) */}
          <Route path="dashboard" element={<DashboardLayout />}>
            <Route index element={<DashboardHome />} />

            {/* Access Denied */}
            <Route path="access-denied" element={<AccessDenied />} />

            {/* Products — Phase 2 */}
            <Route element={<PermissionRoute permission="products.view" />}>
              <Route path="products" element={<ProductList />} />
              <Route path="products/:id" element={<ProductDetail />} />
            </Route>
            <Route element={<PermissionRoute permission="products.create" />}>
              <Route path="products/new" element={<ProductForm />} />
            </Route>
            <Route element={<PermissionRoute permission="products.update" />}>
              <Route path="products/:id/edit" element={<ProductForm />} />
            </Route>

            {/* Inventory — Phase 3 */}
            <Route element={<PermissionRoute permission="inventory.view" />}>
              <Route path="inventory" element={<StockLevels />} />
              <Route path="inventory/batches" element={<BatchList />} />
              <Route path="inventory/movements" element={<StockMovements />} />
            </Route>

            {/* Sales — Phase 4 */}
            <Route element={<PermissionRoute permission="pos.create_sale" />}>
              <Route path="sales" element={<SalesHistory />} />
              <Route path="sales/:id" element={<SaleDetail />} />
            </Route>

            {/* Documents — Phase 5 */}
            <Route element={<PermissionRoute permission="documents.view" />}>
              <Route path="purchase-orders" element={<PurchaseOrders />} />
              <Route path="purchase-orders/:id/receive" element={<ReceivePOPage />} />
              <Route path="quotations" element={<Quotations />} />
              <Route path="credit-notes" element={<CreditNotes />} />
            </Route>
            <Route element={<PermissionRoute permission="documents.create_po" />}>
              <Route path="purchase-orders/new" element={<PurchaseOrderForm />} />
              <Route path="purchase-orders/:id/edit" element={<PurchaseOrderForm />} />
            </Route>
            <Route element={<PermissionRoute permission="documents.create_quotation" />}>
              <Route path="quotations/new" element={<QuotationForm />} />
              <Route path="quotations/:id/edit" element={<QuotationForm />} />
            </Route>

            {/* Customers & Suppliers — Phase 6 */}
            <Route element={<PermissionRoute permission="customers.view" />}>
              <Route path="customers" element={<CustomerList />} />
            </Route>
            <Route element={<PermissionRoute permission="suppliers.view" />}>
              <Route path="suppliers" element={<SupplierList />} />
            </Route>

            {/* AI — Phase 7 */}
            <Route element={<PermissionRoute permission="ai.forecast" />}>
              <Route path="ai/forecast" element={<SalesForecast />} />
            </Route>
            <Route element={<PermissionRoute permission="ai.risk" />}>
              <Route path="ai/risk" element={<RiskDetection />} />
            </Route>
            <Route element={<PermissionRoute permission="ai.recommendations" />}>
              <Route path="ai/recommendations" element={<Recommendations />} />
            </Route>

            {/* Reports — Phase 8 */}
            <Route element={<PermissionRoute permission="reports.view" />}>
              <Route path="reports" element={<ReportsDashboard />} />
            </Route>
            <Route element={<PermissionRoute permission="admin.view_audit_log" />}>
              <Route path="reports/audit" element={<AuditLog />} />
            </Route>

            {/* Settings — Phase 9 */}
            <Route element={<PermissionRoute permission="admin.manage_settings" />}>
              <Route path="settings" element={<GeneralSettings />} />
            </Route>
            <Route element={<PermissionRoute permission="admin.manage_users" />}>
              <Route path="settings/users" element={<UserManagement />} />
              <Route path="settings/roles" element={<RoleManagement />} />
            </Route>
            <Route element={<PermissionRoute permission="admin.manage_warehouses" />}>
              <Route path="settings/warehouses" element={<WarehouseSettings />} />
            </Route>
            <Route element={<PermissionRoute permission="admin.manage_settings" />}>
              <Route path="settings/categories" element={<CategorySettings />} />
            </Route>
          </Route>

          {/* Catch-all */}
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>

        <Toaster
          position="top-right"
          toastOptions={{
            className: 'font-mono text-xs font-bold uppercase tracking-wider border-2 border-structural',
            duration: 4000,
          }}
        />
      </BrowserRouter>
    </AuthProvider>
  )
}

export default App
