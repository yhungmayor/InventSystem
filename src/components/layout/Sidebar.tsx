import { Link, useLocation } from 'react-router-dom'
import {
  LayoutDashboard, Monitor, Box, Warehouse, Layers, ArrowLeftRight,
  Receipt, Users, ClipboardList, FileText, FileMinus,
  TrendingUp, AlertTriangle, Lightbulb,
  BarChart3, ScrollText, Truck, Settings, ChevronsLeft, ChevronsRight,
  UserCog, ShieldCheck, Warehouse as WarehouseIcon, Tag,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import { useUIStore } from '@/stores/uiStore'
import { usePermissions } from '@/hooks/usePermissions'

interface NavItem {
  label: string
  path: string
  icon: React.ReactNode
  permission?: string
}

interface NavGroup {
  title: string
  items: NavItem[]
}

const navGroups: NavGroup[] = [
  {
    title: 'Main',
    items: [
      { label: 'Dashboard', path: '/dashboard', icon: <LayoutDashboard className="w-5 h-5" /> },
      { label: 'POS Terminal', path: '/pos', icon: <Monitor className="w-5 h-5" />, permission: 'pos.create_sale' },
    ],
  },
  {
    title: 'Inventory',
    items: [
      { label: 'Products', path: '/dashboard/products', icon: <Box className="w-5 h-5" />, permission: 'products.view' },
      { label: 'Stock Levels', path: '/dashboard/inventory', icon: <Warehouse className="w-5 h-5" />, permission: 'inventory.view' },
      { label: 'Batches', path: '/dashboard/inventory/batches', icon: <Layers className="w-5 h-5" />, permission: 'inventory.view' },
      { label: 'Movements', path: '/dashboard/inventory/movements', icon: <ArrowLeftRight className="w-5 h-5" />, permission: 'inventory.view' },
    ],
  },
  {
    title: 'Sales',
    items: [
      { label: 'Sales History', path: '/dashboard/sales', icon: <Receipt className="w-5 h-5" />, permission: 'pos.create_sale' },
      { label: 'Customers', path: '/dashboard/customers', icon: <Users className="w-5 h-5" />, permission: 'customers.view' },
    ],
  },
  {
    title: 'Documents',
    items: [
      { label: 'Purchase Orders', path: '/dashboard/purchase-orders', icon: <ClipboardList className="w-5 h-5" />, permission: 'documents.view' },
      { label: 'Quotations', path: '/dashboard/quotations', icon: <FileText className="w-5 h-5" />, permission: 'documents.view' },
      { label: 'Credit Notes', path: '/dashboard/credit-notes', icon: <FileMinus className="w-5 h-5" />, permission: 'documents.view' },
    ],
  },
  {
    title: 'AI Intelligence',
    items: [
      { label: 'Sales Forecast', path: '/dashboard/ai/forecast', icon: <TrendingUp className="w-5 h-5" />, permission: 'ai.forecast' },
      { label: 'Risk Detection', path: '/dashboard/ai/risk', icon: <AlertTriangle className="w-5 h-5" />, permission: 'ai.risk' },
      { label: 'Recommendations', path: '/dashboard/ai/recommendations', icon: <Lightbulb className="w-5 h-5" />, permission: 'ai.recommendations' },
    ],
  },
  {
    title: 'Admin',
    items: [
      { label: 'Reports', path: '/dashboard/reports', icon: <BarChart3 className="w-5 h-5" />, permission: 'reports.view' },
      { label: 'Audit Log', path: '/dashboard/reports/audit', icon: <ScrollText className="w-5 h-5" />, permission: 'admin.view_audit_log' },
      { label: 'Suppliers', path: '/dashboard/suppliers', icon: <Truck className="w-5 h-5" />, permission: 'suppliers.view' },
      { label: 'Settings', path: '/dashboard/settings', icon: <Settings className="w-5 h-5" />, permission: 'admin.manage_settings' },
      { label: 'Users', path: '/dashboard/settings/users', icon: <UserCog className="w-5 h-5" />, permission: 'admin.manage_users' },
      { label: 'Roles', path: '/dashboard/settings/roles', icon: <ShieldCheck className="w-5 h-5" />, permission: 'admin.manage_users' },
      { label: 'Warehouses', path: '/dashboard/settings/warehouses', icon: <WarehouseIcon className="w-5 h-5" />, permission: 'admin.manage_warehouses' },
      { label: 'Categories', path: '/dashboard/settings/categories', icon: <Tag className="w-5 h-5" />, permission: 'admin.manage_settings' },
    ],
  },
]

export function Sidebar() {
  const location = useLocation()
  const collapsed = useUIStore((s) => s.sidebarCollapsed)
  const toggleSidebar = useUIStore((s) => s.toggleSidebar)
  const { hasPermission } = usePermissions()

  const isActive = (path: string) => {
    if (path === '/dashboard') return location.pathname === '/dashboard'
    return location.pathname.startsWith(path)
  }

  return (
    <aside
      className={cn(
        'h-screen sticky top-0 bg-white border-r-2 border-structural flex flex-col transition-all duration-200',
        collapsed ? 'w-16' : 'w-64'
      )}
    >
      {/* Logo */}
      <div className="h-16 flex items-center px-4 border-b-2 border-structural">
        <Link to="/dashboard" className="flex items-center gap-2 overflow-hidden">
          <div className="h-8 w-8 bg-structural text-white flex items-center justify-center font-bold text-xl shrink-0">
            I
          </div>
          {!collapsed && (
            <span className="font-heading font-bold text-lg tracking-tight uppercase whitespace-nowrap">
              Inventory<span className="text-gray-400">.AI</span>
            </span>
          )}
        </Link>
      </div>

      {/* Navigation */}
      <nav className="flex-1 overflow-y-auto py-4">
        {navGroups.map((group) => {
          const visibleItems = group.items.filter(
            (item) => !item.permission || hasPermission(item.permission)
          )
          if (visibleItems.length === 0) return null

          return (
            <div key={group.title} className="mb-4">
              {!collapsed && (
                <div className="px-4 mb-2">
                  <span className="font-mono text-[10px] font-bold uppercase tracking-widest text-structural-light">
                    {group.title}
                  </span>
                </div>
              )}
              {visibleItems.map((item) => (
                <Link
                  key={item.path}
                  to={item.path}
                  title={collapsed ? item.label : undefined}
                  className={cn(
                    'flex items-center gap-3 px-4 py-2.5 mx-2 mb-0.5 font-mono text-xs font-semibold uppercase tracking-wider transition-colors',
                    isActive(item.path)
                      ? 'bg-surface text-structural border-l-2 border-accent-orange'
                      : 'text-structural-light hover:bg-surface hover:text-structural border-l-2 border-transparent'
                  )}
                >
                  <span className="shrink-0">{item.icon}</span>
                  {!collapsed && <span className="truncate">{item.label}</span>}
                </Link>
              ))}
            </div>
          )
        })}
      </nav>

      {/* Collapse toggle */}
      <button
        onClick={toggleSidebar}
        className="h-12 flex items-center justify-center border-t-2 border-structural text-structural-light hover:text-structural hover:bg-surface transition-colors"
      >
        {collapsed ? <ChevronsRight className="w-5 h-5" /> : <ChevronsLeft className="w-5 h-5" />}
      </button>
    </aside>
  )
}
