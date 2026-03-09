// =============================================================================
// Core Types — derived from database schema
// Reference: docs/plans/2026-03-08-database-schema-design.md
// =============================================================================

// -- Tenants & Auth --

export interface Tenant {
  id: string
  name: string
  slug: string
  logo_url: string | null
  currency: string
  timezone: string
  settings: TenantSettings
  created_at: string
  updated_at: string
}

export interface TenantSettings {
  tax_rate?: number
  tax_label?: string
  invoice_prefix?: string
  po_prefix?: string
  quote_prefix?: string
  cn_prefix?: string
  receipt_footer?: string
  // Company contact info (used on A4 invoices)
  address?: string
  phone?: string
  email?: string
  tax_id?: string
}

export interface Profile {
  id: string
  tenant_id: string
  full_name: string
  avatar_url: string | null
  phone: string | null
  role_id: string
  is_active: boolean
  created_at: string
  updated_at: string
}

export interface Role {
  id: string
  tenant_id: string
  name: string
  description: string | null
  is_system: boolean
  created_at: string
}

export interface Permission {
  id: string
  code: string
  description: string
  module: string
}

export interface RolePermission {
  role_id: string
  permission_id: string
}

// -- Products --

export interface Category {
  id: string
  tenant_id: string
  name: string
  parent_id: string | null
  sort_order: number
  created_at: string
  updated_at: string
}

export interface Product {
  id: string
  tenant_id: string
  category_id: string | null
  name: string
  description: string | null
  sku: string
  ai_product_code: string | null
  image_url: string | null
  is_active: boolean
  created_at: string
  updated_at: string
  // Joined fields (not in DB, populated by queries)
  category?: Category
  variants?: ProductVariant[]
}

export interface ProductVariant {
  id: string
  product_id: string
  tenant_id: string
  sku: string
  barcode: string | null
  price: number
  cost_price: number | null
  weight: number | null
  is_active: boolean
  created_at: string
  updated_at: string
  // Joined fields
  product?: Product
  attribute_values?: VariantAttributeValue[]
  inventory_level?: InventoryLevel
}

export interface VariantAttribute {
  id: string
  tenant_id: string
  name: string
  created_at: string
}

export interface VariantAttributeValue {
  variant_id: string
  attribute_id: string
  value: string
  // Joined
  attribute?: VariantAttribute
}

// -- Inventory --

export interface Warehouse {
  id: string
  tenant_id: string
  name: string
  address: string | null
  is_default: boolean
  is_active: boolean
  created_at: string
  updated_at: string
}

export interface InventoryBatch {
  id: string
  tenant_id: string
  variant_id: string
  warehouse_id: string
  batch_number: string
  quantity_received: number
  quantity_remaining: number
  cost_per_unit: number | null
  manufactured_date: string | null
  expiry_date: string | null
  supplier_id: string | null
  received_at: string
  created_at: string
  updated_at: string
  // Joined
  variant?: ProductVariant
  warehouse?: Warehouse
  supplier?: Supplier
}

export interface InventoryLevel {
  id: string
  tenant_id: string
  variant_id: string
  warehouse_id: string
  total_quantity: number
  reorder_point: number
  reorder_quantity: number
  last_updated: string
  // Joined
  variant?: ProductVariant
  warehouse?: Warehouse
}

export type StockMovementType =
  | 'purchase_in'
  | 'sale_out'
  | 'adjustment'
  | 'transfer_in'
  | 'transfer_out'
  | 'return_in'
  | 'waste'

export interface StockMovement {
  id: string
  tenant_id: string
  variant_id: string
  batch_id: string | null
  warehouse_id: string
  type: StockMovementType
  quantity: number
  reference_type: string | null
  reference_id: string | null
  notes: string | null
  performed_by: string
  created_at: string
  // Joined
  variant?: ProductVariant
  batch?: InventoryBatch
  warehouse?: Warehouse
  performer?: Profile
}

// -- Contacts --

export interface Customer {
  id: string
  tenant_id: string
  name: string
  email: string | null
  phone: string | null
  address: string | null
  notes: string | null
  is_active: boolean
  created_at: string
  updated_at: string
}

export interface Supplier {
  id: string
  tenant_id: string
  name: string
  contact_person: string | null
  email: string | null
  phone: string | null
  address: string | null
  notes: string | null
  is_active: boolean
  created_at: string
  updated_at: string
}

// -- Sales --

export type SaleStatus = 'completed' | 'refunded' | 'partially_refunded' | 'voided'
export type PaymentMethod = 'cash' | 'card' | 'mobile_wallet' | 'store_credit'
export type ReturnStatus = 'completed' | 'pending'

export interface Sale {
  id: string
  tenant_id: string
  warehouse_id: string
  customer_id: string | null
  profile_id: string
  invoice_number: string
  subtotal: number
  tax_amount: number
  discount_amount: number
  total: number
  status: SaleStatus
  notes: string | null
  created_at: string
  // Joined
  customer?: Customer
  cashier?: Profile
  warehouse?: Warehouse
  items?: SaleItem[]
  payments?: SalePayment[]
}

export interface SaleItem {
  id: string
  sale_id: string
  variant_id: string
  batch_id: string | null
  quantity: number
  unit_price: number
  cost_price: number | null
  discount: number
  line_total: number
  // Joined
  variant?: ProductVariant
}

export interface SalePayment {
  id: string
  sale_id: string
  method: PaymentMethod
  amount: number
  reference: string | null
  created_at: string
}

export interface Return {
  id: string
  tenant_id: string
  sale_id: string
  profile_id: string
  reason: string | null
  total_refund: number
  refund_method: PaymentMethod
  status: ReturnStatus
  created_at: string
  // Joined
  sale?: Sale
  processor?: Profile
  items?: ReturnItem[]
}

export interface ReturnItem {
  id: string
  return_id: string
  sale_item_id: string
  variant_id: string
  quantity: number
  refund_amount: number
}

// -- Documents --

export type POStatus = 'draft' | 'sent' | 'partially_received' | 'received' | 'cancelled'
export type QuotationStatus = 'draft' | 'sent' | 'accepted' | 'rejected' | 'expired' | 'converted'
export type CreditNoteStatus = 'issued' | 'applied' | 'voided'

export interface PurchaseOrder {
  id: string
  tenant_id: string
  supplier_id: string
  warehouse_id: string
  profile_id: string
  po_number: string
  status: POStatus
  subtotal: number
  tax_amount: number
  total: number
  expected_date: string | null
  notes: string | null
  created_at: string
  updated_at: string
  // Joined
  supplier?: Supplier
  warehouse?: Warehouse
  creator?: Profile
  items?: PurchaseOrderItem[]
}

export interface PurchaseOrderItem {
  id: string
  purchase_order_id: string
  variant_id: string
  quantity_ordered: number
  quantity_received: number
  unit_cost: number
  line_total: number
  // Joined
  variant?: ProductVariant
}

export interface Quotation {
  id: string
  tenant_id: string
  customer_id: string | null
  profile_id: string
  quote_number: string
  status: QuotationStatus
  subtotal: number
  tax_amount: number
  discount_amount: number
  total: number
  valid_until: string | null
  converted_sale_id: string | null
  notes: string | null
  created_at: string
  updated_at: string
  // Joined
  customer?: Customer
  creator?: Profile
  items?: QuotationItem[]
}

export interface QuotationItem {
  id: string
  quotation_id: string
  variant_id: string
  quantity: number
  unit_price: number
  discount: number
  line_total: number
  // Joined
  variant?: ProductVariant
}

export interface CreditNote {
  id: string
  tenant_id: string
  customer_id: string
  return_id: string | null
  profile_id: string
  cn_number: string
  amount: number
  reason: string | null
  status: CreditNoteStatus
  applied_to_sale_id: string | null
  created_at: string
  // Joined
  customer?: Customer
  linked_return?: Return
  issuer?: Profile
}

// -- AI --

export interface AIForecastCache {
  id: string
  tenant_id: string
  variant_id: string
  horizon_days: 7 | 30 | 90
  input_params: AIForecastInput
  predictions: number[]
  total_units: number
  daily_average: number
  peak_day: number
  peak_value: number
  summary: string
  requested_by: string
  created_at: string
}

export interface AIForecastInput {
  lag_1: number
  lag_7: number
  lag_14: number
  lag_30: number
  roll_7: number
  roll_30: number
  day_of_week: number
  month: number
  is_weekend: number
  horizon: 7 | 30 | 90
}

export interface AIRiskCache {
  id: string
  tenant_id: string
  variant_id: string
  ai_product_code: string | null
  risk_label: string
  risk_level: 0 | 1 | 2
  confidence_pct: number
  confidence_low: number
  confidence_medium: number
  confidence_high: number
  explanation: string
  input_params: AIRiskInput | null
  requested_by: string
  created_at: string
}

export interface AIRiskInput {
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

export interface AIRecommendationCache {
  id: string
  tenant_id: string
  variant_id: string
  ai_product_code: string
  cf_results: AIRecommendationCF[]
  cf_total: number
  rules_results: AIRecommendationRule[]
  rules_total: number
  requested_by: string
  created_at: string
}

export interface AIRecommendationCF {
  product: string
  similarity_score: number
  confidence_pct: number
}

export interface AIRecommendationRule {
  recommended_product: string
  confidence_pct: number
  lift: number
  support: number
}

export type ExpiryUrgency = 'immediate' | 'short_term' | 'long_term'

export interface AIExpiryPrediction {
  id: string
  tenant_id: string
  batch_id: string
  variant_id: string
  days_until_expiry: number
  sales_velocity: number
  predicted_units_remaining: number
  urgency_level: ExpiryUrgency
  recommendation: string
  created_at: string
  // Joined
  batch?: InventoryBatch
  variant?: ProductVariant
}

// -- Reporting --

export interface DailySnapshot {
  id: string
  tenant_id: string
  warehouse_id: string
  snapshot_date: string
  total_sales_count: number
  total_revenue: number
  total_cost: number
  total_profit: number
  total_units_sold: number
  total_returns_count: number
  total_refund_amount: number
  total_purchase_orders: number
  total_purchase_cost: number
  new_customers_count: number
  active_products_count: number
  low_stock_count: number
  expired_batches_count: number
  created_at: string
}

export interface DailyProductSnapshot {
  id: string
  tenant_id: string
  variant_id: string
  warehouse_id: string
  snapshot_date: string
  quantity_sold: number
  revenue: number
  cost: number
  stock_level: number
}

export interface AuditLogEntry {
  id: string
  tenant_id: string
  profile_id: string
  action: string
  entity_type: string
  entity_id: string | null
  old_values: Record<string, unknown> | null
  new_values: Record<string, unknown> | null
  ip_address: string | null
  created_at: string
  // Joined
  user?: Profile
}

// -- Reports --

export type ReportPeriod = 'today' | '7d' | '30d' | '90d' | 'custom'

export interface ReportDateRange {
  from: string   // ISO date  yyyy-mm-dd
  to: string     // ISO date  yyyy-mm-dd
  label: string  // e.g. 'Last 7 Days'
}

export interface ReportKPIs {
  totalRevenue: number
  totalSales: number
  totalProfit: number
  totalUnitsSold: number
  totalReturns: number
  totalRefundAmount: number
  avgOrderValue: number
  newCustomers: number
}

export interface ReportKPIComparison {
  current: ReportKPIs
  previous: ReportKPIs
  /** Percentage change for each KPI — null when previous is zero */
  changes: Record<keyof ReportKPIs, number | null>
}

export interface CategoryRevenue {
  categoryId: string
  categoryName: string
  revenue: number
  unitsSold: number
}

export interface StockHealthBucket {
  label: string           // 'Healthy' | 'Low Stock' | 'Out of Stock' | 'Overstocked'
  count: number
  color: string           // Tailwind-friendly hex
}

export interface WarehouseReportRow {
  warehouseId: string
  warehouseName: string
  totalRevenue: number
  totalSales: number
  totalProducts: number
  lowStockCount: number
}

export interface AuditLogFilters {
  dateFrom?: string
  dateTo?: string
  userId?: string
  action?: string
  entityType?: string
  search?: string
}

export interface AuditLogPage {
  entries: AuditLogEntry[]
  total: number
  page: number
  pageSize: number
}

// -- POS Cart (client-side only, not in DB) --

export interface CartItem {
  variantId: string
  productName: string
  variantLabel: string
  sku: string
  quantity: number
  unitPrice: number
  costPrice: number | null
  discount: number
  lineTotal: number
  batchId: string | null
  maxStock: number
}
