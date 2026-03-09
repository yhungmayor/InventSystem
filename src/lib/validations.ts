import { z } from 'zod'

export const loginSchema = z.object({
  email: z
    .string()
    .min(1, 'Email is required')
    .email('Enter a valid email address'),
  password: z
    .string()
    .min(1, 'Password is required'),
})

export type LoginFormValues = z.infer<typeof loginSchema>

export const signupSchema = z.object({
  fullName: z
    .string()
    .min(2, 'Name must be at least 2 characters')
    .max(100, 'Name must be less than 100 characters'),
  email: z
    .string()
    .min(1, 'Email is required')
    .email('Enter a valid email address'),
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters')
    .regex(/[A-Z]/, 'Password must contain an uppercase letter')
    .regex(/[0-9]/, 'Password must contain a number'),
  confirmPassword: z
    .string()
    .min(1, 'Confirm your password'),
}).refine((data) => data.password === data.confirmPassword, {
  message: 'Passwords do not match',
  path: ['confirmPassword'],
})

export type SignupFormValues = z.infer<typeof signupSchema>

export const onboardingSchema = z.object({
  businessName: z
    .string()
    .min(2, 'Business name must be at least 2 characters')
    .max(100, 'Business name must be less than 100 characters'),
  slug: z
    .string()
    .min(2, 'Slug must be at least 2 characters')
    .max(50, 'Slug must be less than 50 characters')
    .regex(/^[a-z0-9-]+$/, 'Slug can only contain lowercase letters, numbers, and hyphens'),
  currency: z
    .string()
    .min(1, 'Select a currency'),
})

export type OnboardingFormValues = z.infer<typeof onboardingSchema>

export const forgotPasswordSchema = z.object({
  email: z
    .string()
    .min(1, 'Email is required')
    .email('Enter a valid email address'),
})

export type ForgotPasswordFormValues = z.infer<typeof forgotPasswordSchema>

// =============================================================================
// Category schemas
// =============================================================================

export const categorySchema = z.object({
  name: z.string().min(1, 'Category name is required').max(100),
  parent_id: z.string().uuid().nullable().optional(),
})

export type CategoryFormData = z.infer<typeof categorySchema>

// =============================================================================
// Variant schemas
// =============================================================================

/**
 * One row in the variant table (one per combination, e.g. "S / Red").
 * attribute_values: flat list of { attribute_id, value } pairs.
 */
export const variantRowSchema = z.object({
  /** Unique variant SKU within tenant — required */
  sku: z.string().min(1, 'Variant SKU is required').max(100),
  price: z.number({ error: 'Price is required' }).min(0, 'Price must be 0 or greater'),
  cost_price: z.number().min(0).nullable().optional(),
  barcode: z.string().max(100).nullable().optional(),
  weight: z.number().min(0).nullable().optional(),
  is_active: z.boolean().default(true),
  /** Flat attribute values: [{ attribute_id: 'uuid', value: 'Red' }, ...] */
  attribute_values: z
    .array(
      z.object({
        attribute_id: z.string().uuid(),
        value: z.string().min(1),
      })
    )
    .default([]),
})

export type VariantRowFormData = z.infer<typeof variantRowSchema>

// =============================================================================
// Product schemas
// =============================================================================

export const productBaseSchema = z.object({
  name: z.string().min(1, 'Product name is required').max(255),
  sku: z.string().min(1, 'SKU is required').max(100),
  description: z.string().max(2000).nullable().optional(),
  category_id: z.string().uuid().nullable().optional(),
  ai_product_code: z.string().max(100).nullable().optional(),
  image_url: z.string().url().nullable().optional(),
  is_active: z.boolean().default(true),
})

/**
 * Full product form: base fields + variants array.
 * A product MUST have at least one variant.
 */
export const productFormSchema = productBaseSchema.extend({
  variants: z.array(variantRowSchema).min(1, 'At least one variant is required'),
})

export type ProductBaseFormData = z.infer<typeof productBaseSchema>
export type ProductFormData = z.infer<typeof productFormSchema>

// =============================================================================
// Attribute definition schema (for adding a new attribute dimension like "Color")
// =============================================================================

export const variantAttributeSchema = z.object({
  name: z.string().min(1, 'Attribute name is required').max(50),
})

export type VariantAttributeFormData = z.infer<typeof variantAttributeSchema>

// =============================================================================
// Warehouse schemas
// =============================================================================

export const warehouseSchema = z.object({
  name: z.string().min(1, 'Warehouse name is required').max(100),
  address: z.string().max(500).nullable().optional(),
  is_default: z.boolean().default(false),
  is_active: z.boolean().default(true),
})

export type WarehouseFormData = z.infer<typeof warehouseSchema>

// =============================================================================
// Stock adjustment schemas
// =============================================================================

/**
 * Adjust Stock: Add, Remove, or Set absolute quantity for a variant
 * in a specific warehouse. Creates one stock_movement row.
 */
export const adjustStockSchema = z.object({
  /** 'Add' → positive movement, 'Remove' → negative, 'Set' → derived delta */
  type: z.enum(['Add', 'Remove', 'Set']),
  /** Must be > 0. For 'Set', this is the target total quantity. */
  quantity: z.number().int('Must be a whole number').min(1, 'Quantity must be at least 1'),
  reason: z.string().min(1, 'Reason is required').max(500),
  warehouse_id: z.string().uuid('Select a warehouse'),
  /** Optional batch to associate the movement with */
  batch_id: z.string().uuid().nullable().optional(),
})

export type AdjustStockFormData = z.infer<typeof adjustStockSchema>

/**
 * Transfer Stock: Move quantity from one warehouse to another.
 * Creates two stock_movements: transfer_out + transfer_in.
 */
export const transferStockSchema = z
  .object({
    source_warehouse_id: z.string().uuid('Select source warehouse'),
    dest_warehouse_id: z.string().uuid('Select destination warehouse'),
    batch_id: z.string().uuid().nullable().optional(),
    quantity: z.number().int().min(1, 'Quantity must be at least 1'),
    notes: z.string().max(500).nullable().optional(),
  })
  .refine(
    (data) => data.source_warehouse_id !== data.dest_warehouse_id,
    {
      message: 'Source and destination warehouses must be different',
      path: ['dest_warehouse_id'],
    }
  )

export type TransferStockFormData = z.infer<typeof transferStockSchema>

// =============================================================================
// Receive batch schema
// =============================================================================

/**
 * Receive Stock: Create an inventory_batch and a purchase_in stock_movement.
 */
export const receiveBatchSchema = z.object({
  /** The specific variant being received */
  variant_id: z.string().uuid('Select a product variant'),
  warehouse_id: z.string().uuid('Select a warehouse'),
  supplier_id: z.string().uuid().nullable().optional(),
  batch_number: z.string().min(1, 'Batch number is required').max(100),
  quantity_received: z.number().int().min(1, 'Quantity must be at least 1'),
  cost_per_unit: z.number().min(0).nullable().optional(),
  manufactured_date: z.string().nullable().optional(),
  expiry_date: z.string().nullable().optional(),
  /** Optional link to an open PO */
  purchase_order_id: z.string().uuid().nullable().optional(),
  notes: z.string().max(500).nullable().optional(),
})

export type ReceiveBatchFormData = z.infer<typeof receiveBatchSchema>

// ─── POS & SALES SCHEMAS ───────────────────────────────────────────────────

export const cartItemSchema = z.object({
  id: z.string().min(1),                         // local key (crypto.randomUUID())
  variantId: z.string().uuid(),
  productId: z.string().uuid(),
  productName: z.string(),
  variantSku: z.string(),
  variantLabel: z.string(),                      // e.g. "Red / Large" or "Default"
  price: z.number().positive(),
  quantity: z.number().int().min(1, 'Quantity must be at least 1'),
  discount: z.number().min(0).default(0),        // per-item flat discount
  maxStock: z.number().int().min(0),
  imageUrl: z.string().optional(),
  costPrice: z.number().optional(),
})

export type CartItem = z.infer<typeof cartItemSchema>

export const paymentRowSchema = z.object({
  id: z.string().min(1),                         // local key
  method: z.enum(['cash', 'card', 'mobile_wallet', 'store_credit']),
  amount: z.number().min(0, 'Amount must be 0 or more'),
  reference: z.string().default(''),             // card last4, mobile ref, etc.
})

export type PaymentRow = z.infer<typeof paymentRowSchema>

export const completeSaleSchema = z.object({
  warehouseId: z.string().uuid(),
  customerId: z.string().uuid().optional(),
  items: z.array(cartItemSchema).min(1, 'Cart is empty'),
  payments: z.array(paymentRowSchema).min(1, 'At least one payment required'),
  discountAmount: z.number().min(0).default(0),  // cart-level discount
  taxAmount: z.number().min(0).default(0),
  subtotal: z.number().positive(),
  total: z.number().positive(),
  notes: z.string().optional(),
})

export type CompleteSalePayload = z.infer<typeof completeSaleSchema>

export const returnSchema = z.object({
  saleId: z.string().uuid(),
  items: z.array(z.object({
    saleItemId: z.string().uuid(),
    variantId: z.string().uuid(),
    quantity: z.number().int().min(1),
    refundAmount: z.number().min(0),
  })).min(1, 'Select at least one item to return'),
  reason: z.string().min(1, 'Reason is required'),
  refundMethod: z.enum(['cash', 'card', 'store_credit']),
  totalRefund: z.number().positive(),
})

export type ReturnPayload = z.infer<typeof returnSchema>

export const salesFiltersSchema = z.object({
  search: z.string().default(''),                // invoice number search
  dateFrom: z.string().default(''),
  dateTo: z.string().default(''),
  status: z.enum(['', 'completed', 'refunded', 'partially_refunded', 'voided']).default(''),
  customerId: z.string().uuid().optional(),
  page: z.number().int().min(1).default(1),
  pageSize: z.number().int().default(25),
})

export type SalesFilters = z.infer<typeof salesFiltersSchema>

// ─── DOCUMENT SCHEMAS ──────────────────────────────────────────────────────

export const supplierQuickCreateSchema = z.object({
  name: z.string().min(2, 'Supplier name must be at least 2 characters').max(100),
  email: z.string().email('Enter a valid email').optional().or(z.literal('')),
  phone: z.string().max(30).optional().or(z.literal('')),
})

export type SupplierQuickCreateFormData = z.infer<typeof supplierQuickCreateSchema>

export const purchaseOrderLineSchema = z.object({
  variantId: z.string().uuid('Select a product variant'),
  productName: z.string(),   // display only, not persisted
  variantSku: z.string(),    // display only, not persisted
  quantityOrdered: z.number().int().min(1, 'Quantity must be at least 1'),
  unitCost: z.number().min(0, 'Cost cannot be negative'),
  lineTotal: z.number().min(0),
})

export type PurchaseOrderLineFormData = z.infer<typeof purchaseOrderLineSchema>

export const purchaseOrderSchema = z.object({
  supplierId: z.string().uuid('Select a supplier'),
  warehouseId: z.string().uuid('Select a warehouse'),
  expectedDate: z.string().optional().or(z.literal('')),
  notes: z.string().max(500).optional().or(z.literal('')),
  taxRate: z.number().min(0).max(100),
  items: z.array(purchaseOrderLineSchema).min(1, 'Add at least one item'),
})

export type PurchaseOrderFormData = z.infer<typeof purchaseOrderSchema>

export const receivePOItemSchema = z.object({
  poItemId: z.string().uuid(),
  variantId: z.string().uuid(),
  productName: z.string(),
  variantSku: z.string(),
  quantityOrdered: z.number().int(),
  quantityReceived: z.number().int(),   // already received so far
  quantityToReceive: z.number().int().min(0),
  unitCost: z.number().min(0),
  batchNumber: z.string().min(1, 'Batch number is required'),
  manufacturedDate: z.string().optional().or(z.literal('')),
  expiryDate: z.string().optional().or(z.literal('')),
})

export type ReceivePOItemFormData = z.infer<typeof receivePOItemSchema>

export const receivePOSchema = z.object({
  items: z.array(receivePOItemSchema),
  notes: z.string().max(500).optional().or(z.literal('')),
})

export type ReceivePOFormData = z.infer<typeof receivePOSchema>

// ─── QUOTATION SCHEMAS ─────────────────────────────────────────────────────

export const customerQuickCreateSchema = z.object({
  name: z.string().min(2, 'Customer name must be at least 2 characters').max(100),
  email: z.string().email('Enter a valid email').optional().or(z.literal('')),
  phone: z.string().max(30).optional().or(z.literal('')),
})
export type CustomerQuickCreateFormData = z.infer<typeof customerQuickCreateSchema>

export const quotationLineSchema = z.object({
  variantId: z.string().uuid('Select a product variant'),
  productName: z.string(),
  variantSku: z.string(),
  quantity: z.number().int().min(1, 'Quantity must be at least 1'),
  unitPrice: z.number().min(0, 'Price cannot be negative'),
  discount: z.number().min(0, 'Discount cannot be negative').default(0),
  lineTotal: z.number().min(0),
})
export type QuotationLineFormData = z.infer<typeof quotationLineSchema>

export const quotationSchema = z.object({
  customerId: z.string().uuid().optional().or(z.literal('')),
  validUntil: z.string().optional().or(z.literal('')),
  notes: z.string().max(500).optional().or(z.literal('')),
  taxRate: z.number().min(0).max(100).default(0),
  items: z.array(quotationLineSchema).min(1, 'Add at least one item'),
})
export type QuotationFormData = z.infer<typeof quotationSchema>

// ─── CREDIT NOTE SCHEMAS ───────────────────────────────────────────────────

export const issueCreditNoteSchema = z.object({
  customerId: z.string().uuid('Select a customer'),
  amount: z.number().positive('Amount must be greater than zero'),
  reason: z.string().min(2, 'Reason is required').max(500),
})
export type IssueCreditNoteFormData = z.infer<typeof issueCreditNoteSchema>

export const applyCreditNoteSchema = z.object({
  saleId: z.string().uuid('Select a sale'),
})
export type ApplyCreditNoteFormData = z.infer<typeof applyCreditNoteSchema>

export const convertToSaleSchema = z.object({
  warehouseId: z.string().uuid('Select a warehouse'),
})
export type ConvertToSaleFormData = z.infer<typeof convertToSaleSchema>

// ─── SUPPLIER SCHEMAS ──────────────────────────────────────────────────────

export const supplierSchema = z.object({
  name: z
    .string()
    .min(2, 'Name must be at least 2 characters')
    .max(100, 'Name must be less than 100 characters'),
  contact_person: z.string().max(100, 'Contact name too long').optional().or(z.literal('')),
  email: z
    .string()
    .email('Enter a valid email address')
    .optional()
    .or(z.literal('')),
  phone: z.string().max(30, 'Phone too long').optional().or(z.literal('')),
  address: z.string().max(500, 'Address too long').optional().or(z.literal('')),
  notes: z.string().max(1000, 'Notes too long').optional().or(z.literal('')),
})

export type SupplierFormData = z.infer<typeof supplierSchema>

// ─── CUSTOMER SCHEMAS ─────────────────────────────────────────────────────

export const customerSchema = z.object({
  name: z
    .string()
    .min(2, 'Name must be at least 2 characters')
    .max(100, 'Name must be less than 100 characters'),
  email: z
    .string()
    .email('Enter a valid email address')
    .optional()
    .or(z.literal('')),
  phone: z.string().max(30, 'Phone too long').optional().or(z.literal('')),
  address: z.string().max(500, 'Address too long').optional().or(z.literal('')),
  notes: z.string().max(1000, 'Notes too long').optional().or(z.literal('')),
})

export type CustomerFormData = z.infer<typeof customerSchema>

// ─── SETTINGS & ADMINISTRATION SCHEMAS ─────────────────────────────────────

export const tenantProfileSchema = z.object({
  name: z
    .string()
    .min(2, 'Business name must be at least 2 characters')
    .max(100, 'Business name must be less than 100 characters'),
  currency: z.string().min(1, 'Select a currency'),
  timezone: z.string().min(1, 'Select a timezone'),
  logo_url: z.string().url('Enter a valid URL').optional().or(z.literal('')),
})

export type TenantProfileFormData = z.infer<typeof tenantProfileSchema>

export const tenantSettingsSchema = z.object({
  tax_rate: z.number().min(0, 'Tax rate cannot be negative').max(100, 'Tax rate cannot exceed 100').optional(),
  tax_label: z.string().max(50, 'Tax label too long').optional().or(z.literal('')),
  invoice_prefix: z.string().max(20, 'Prefix too long').optional().or(z.literal('')),
  po_prefix: z.string().max(20, 'Prefix too long').optional().or(z.literal('')),
  quote_prefix: z.string().max(20, 'Prefix too long').optional().or(z.literal('')),
  cn_prefix: z.string().max(20, 'Prefix too long').optional().or(z.literal('')),
  receipt_footer: z.string().max(500, 'Footer text too long').optional().or(z.literal('')),
  // Company contact info (displayed on A4 invoices)
  address: z.string().max(500, 'Address too long').optional().or(z.literal('')),
  phone: z.string().max(30, 'Phone number too long').optional().or(z.literal('')),
  email: z.string().email('Enter a valid email').optional().or(z.literal('')),
  tax_id: z.string().max(50, 'Tax/VAT ID too long').optional().or(z.literal('')),
})

export type TenantSettingsFormData = z.infer<typeof tenantSettingsSchema>

export const roleSchema = z.object({
  name: z
    .string()
    .min(2, 'Role name must be at least 2 characters')
    .max(50, 'Role name must be less than 50 characters'),
  description: z.string().max(500, 'Description too long').optional().or(z.literal('')),
})

export type RoleFormData = z.infer<typeof roleSchema>

export const inviteUserSchema = z.object({
  email: z
    .string()
    .min(1, 'Email is required')
    .email('Enter a valid email address'),
  full_name: z
    .string()
    .min(2, 'Name must be at least 2 characters')
    .max(100, 'Name must be less than 100 characters'),
  role_id: z.string().uuid('Select a role'),
})

export type InviteUserFormData = z.infer<typeof inviteUserSchema>
