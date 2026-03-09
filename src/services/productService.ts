import { supabase } from '@/lib/supabase'
import { useAuthStore } from '@/stores/authStore'
import { logAudit } from '@/lib/auditLog'
import type { Product, ProductVariant } from '@/types'
import type { ProductFormData } from '@/lib/validations'

// The full join query used by both getList and getById
const PRODUCT_SELECT = `
  *,
  category:categories(id, name, parent_id, sort_order, created_at, updated_at),
  variants:product_variants(
    *,
    attribute_values:variant_attribute_values(
      variant_id,
      attribute_id,
      value,
      attribute:variant_attributes(id, name, created_at)
    )
  )
` as const

interface GetListParams {
  /** Full-text search on product name or SKU */
  search?: string
  /** Filter by category UUID */
  categoryId?: string
  /** Filter by is_active */
  isActive?: boolean
  /** Column to sort by */
  sortBy?: string
  /** Sort direction */
  sortDesc?: boolean
  /** Page number (0-indexed) */
  page?: number
  /** Rows per page */
  pageSize?: number
}

interface GetListResult {
  data: Product[]
  total: number
}

/**
 * Product service — CRUD for products and their variants.
 *
 * Every product has at least one variant (even "simple" products with no
 * attribute dimensions have a single default variant). This is the DB model.
 *
 * Create/update uses a transaction-like approach:
 *   1. Upsert the product row
 *   2. Delete all existing variants (cascade deletes attribute values)
 *   3. Insert new variants + their attribute values
 *
 * This keeps the logic simple and predictable at the cost of re-creating
 * unchanged variants. Acceptable for an inventory system (not high-frequency writes).
 */
export const productService = {
  /**
   * Paginated, filterable product list with category and variant join.
   */
  async getList(params: GetListParams): Promise<GetListResult> {
    const {
      search,
      categoryId,
      isActive,
      sortBy = 'created_at',
      sortDesc = true,
      page = 0,
      pageSize = 25,
    } = params

    let query = supabase
      .from('products')
      .select(PRODUCT_SELECT, { count: 'exact' })

    if (search) {
      // Supabase ilike: case-insensitive contains
      query = query.or(`name.ilike.%${search}%,sku.ilike.%${search}%`)
    }

    if (categoryId) {
      query = query.eq('category_id', categoryId)
    }

    if (isActive !== undefined) {
      query = query.eq('is_active', isActive)
    }

    query = query
      .order(sortBy, { ascending: !sortDesc })
      .range(page * pageSize, (page + 1) * pageSize - 1)

    const { data, error, count } = await query

    if (error) throw new Error(error.message)
    return { data: (data ?? []) as Product[], total: count ?? 0 }
  },

  /**
   * Fetch a single product with all variants and attribute values.
   */
  async getById(id: string): Promise<Product> {
    const { data, error } = await supabase
      .from('products')
      .select(PRODUCT_SELECT)
      .eq('id', id)
      .single()

    if (error) throw new Error(error.message)
    return data as Product
  },

  /**
   * Create a new product with its variants.
   * Returns the created product with all joined data.
   */
  async create(values: ProductFormData): Promise<Product> {
    // 1. Insert product
    const { data: product, error: productError } = await supabase
      .from('products')
      .insert({
        name: values.name,
        sku: values.sku,
        description: values.description ?? null,
        category_id: values.category_id ?? null,
        ai_product_code: values.ai_product_code ?? null,
        image_url: values.image_url ?? null,
        is_active: values.is_active,
        tenant_id: useAuthStore.getState().profile!.tenant_id,
      })
      .select('id')
      .single()

    if (productError) throw new Error(productError.message)
    const productId = (product as { id: string }).id

    // 2. Insert variants + attribute values
    await productService._insertVariants(productId, values.variants)

    // 3. Return fully joined product
    const created = await productService.getById(productId)
    logAudit({ action: 'create', entityType: 'product', entityId: productId, newValues: { name: values.name, sku: values.sku } })
    return created
  },

  /**
   * Update a product. Replaces all variants (delete + re-insert).
   */
  async update(id: string, values: ProductFormData): Promise<Product> {
    // 1. Update product row
    const { error: productError } = await supabase
      .from('products')
      .update({
        name: values.name,
        sku: values.sku,
        description: values.description ?? null,
        category_id: values.category_id ?? null,
        ai_product_code: values.ai_product_code ?? null,
        image_url: values.image_url ?? null,
        is_active: values.is_active,
        updated_at: new Date().toISOString(),
      })
      .eq('id', id)

    if (productError) throw new Error(productError.message)

    // 2. Delete all existing variants (variant_attribute_values cascade)
    const { error: deleteError } = await supabase
      .from('product_variants')
      .delete()
      .eq('product_id', id)

    if (deleteError) throw new Error(deleteError.message)

    // 3. Insert new variants
    await productService._insertVariants(id, values.variants)

    logAudit({ action: 'update', entityType: 'product', entityId: id, newValues: { name: values.name, sku: values.sku } })
    return productService.getById(id)
  },

  /**
   * Toggle a product's is_active flag.
   */
  async toggleActive(id: string, isActive: boolean): Promise<void> {
    const { error } = await supabase
      .from('products')
      .update({ is_active: isActive, updated_at: new Date().toISOString() })
      .eq('id', id)

    if (error) throw new Error(error.message)
    logAudit({ action: 'update', entityType: 'product', entityId: id, newValues: { is_active: isActive } })
  },

  /**
   * Delete a product (cascades to variants and their attribute values).
   * Note: will fail if stock movements reference variants. Check first.
   */
  async delete(id: string): Promise<void> {
    const { error } = await supabase
      .from('products')
      .delete()
      .eq('id', id)

    if (error) throw new Error(error.message)
    logAudit({ action: 'delete', entityType: 'product', entityId: id })
  },

  /**
   * Bulk delete products.
   */
  async bulkDelete(ids: string[]): Promise<void> {
    const { error } = await supabase
      .from('products')
      .delete()
      .in('id', ids)

    if (error) throw new Error(error.message)
    logAudit({ action: 'bulk_delete', entityType: 'product', newValues: { ids, count: ids.length } })
  },

  /**
   * Bulk toggle active state.
   */
  async bulkSetActive(ids: string[], isActive: boolean): Promise<void> {
    const { error } = await supabase
      .from('products')
      .update({ is_active: isActive, updated_at: new Date().toISOString() })
      .in('id', ids)

    if (error) throw new Error(error.message)
    logAudit({ action: 'bulk_update', entityType: 'product', newValues: { ids, is_active: isActive, count: ids.length } })
  },

  /**
   * Check if a SKU is available (not taken by another product in this tenant).
   * Pass excludeId to allow the current product's own SKU during edit.
   * Returns true if available.
   */
  async checkSkuAvailable(sku: string, excludeId?: string): Promise<boolean> {
    let query = supabase
      .from('products')
      .select('id')
      .eq('sku', sku)

    if (excludeId) {
      query = query.neq('id', excludeId)
    }

    const { data, error } = await query.single()

    // PGRST116 = "no rows returned" — SKU is available
    if (error?.code === 'PGRST116') return true
    if (error) throw new Error(error.message)
    return !data
  },

  /**
   * Get recent sales for a product (used in ProductDetail Sales History tab).
   * Joins sale_items → sales → customers.
   */
  async getRecentSales(productId: string, limit = 20) {
    // Step 1: get variant IDs for this product
    const { data: variants, error: variantError } = await supabase
      .from('product_variants')
      .select('id')
      .eq('product_id', productId)

    if (variantError) throw new Error(variantError.message)
    const variantIds = (variants ?? []).map((v: { id: string }) => v.id)
    if (variantIds.length === 0) return []

    // Step 2: fetch sale items for those variants
    const { data, error } = await supabase
      .from('sale_items')
      .select(`
        *,
        variant:product_variants(id, sku, product_id),
        sale:sales(
          id, invoice_number, total, created_at,
          customer:customers(id, name)
        )
      `)
      .in('variant_id', variantIds)
      .order('created_at', { ascending: false, foreignTable: 'sales' })
      .limit(limit)

    if (error) throw new Error(error.message)
    return data
  },

  // ---------------------------------------------------------------------------
  // Internal helpers
  // ---------------------------------------------------------------------------

  /**
   * Insert variants and their attribute values for a product.
   * Called by both create() and update().
   */
  async _insertVariants(
    productId: string,
    variants: ProductFormData['variants']
  ): Promise<void> {
    for (const variant of variants) {
      // Insert variant row
      const { data: newVariant, error: variantError } = await supabase
        .from('product_variants')
        .insert({
          product_id: productId,
          sku: variant.sku,
          price: variant.price,
          cost_price: variant.cost_price ?? null,
          barcode: variant.barcode ?? null,
          weight: variant.weight ?? null,
          is_active: variant.is_active,
          tenant_id: useAuthStore.getState().profile!.tenant_id,
        })
        .select('id')
        .single()

      if (variantError) throw new Error(variantError.message)
      const variantId = (newVariant as { id: string }).id

      // Insert attribute values if any
      if (variant.attribute_values && variant.attribute_values.length > 0) {
        const { error: avError } = await supabase
          .from('variant_attribute_values')
          .insert(
            variant.attribute_values.map((av) => ({
              variant_id: variantId,
              attribute_id: av.attribute_id,
              value: av.value,
            }))
          )

        if (avError) throw new Error(avError.message)
      }
    }
  },
}

// =============================================================================
// Variant attribute service (fetches attribute definitions like "Size", "Color")
// =============================================================================

export const variantAttributeService = {
  /**
   * Get all variant attribute definitions for this tenant.
   * e.g. [{ id: 'uuid', name: 'Size' }, { id: 'uuid', name: 'Color' }]
   */
  async getAll(): Promise<{ id: string; name: string; created_at: string }[]> {
    const { data, error } = await supabase
      .from('variant_attributes')
      .select('id, name, created_at')
      .order('name')

    if (error) throw new Error(error.message)
    return data ?? []
  },

  /**
   * Create a new attribute dimension (e.g. "Material").
   */
  async create(name: string): Promise<{ id: string; name: string; created_at: string }> {
    const { data, error } = await supabase
      .from('variant_attributes')
      .insert({ name, tenant_id: useAuthStore.getState().profile!.tenant_id })
      .select('id, name, created_at')
      .single()

    if (error) throw new Error(error.message)
    return data
  },
}

// =============================================================================
// CSV import/export utilities
// =============================================================================

/**
 * Convert products array to flat CSV rows for export.
 * Each variant gets its own row (one product = N rows for N variants).
 */
export function productsToCSVRows(products: Product[]): Record<string, unknown>[] {
  return products.flatMap((product) => {
    const variants = product.variants ?? []
    if (variants.length === 0) {
      return [{
        product_name: product.name,
        product_sku: product.sku,
        category: product.category?.name ?? '',
        description: product.description ?? '',
        ai_product_code: product.ai_product_code ?? '',
        is_active: product.is_active,
        variant_sku: '' as string,
        price: '' as string | number,
        cost_price: '' as string | number,
        barcode: '' as string,
        weight: '' as string | number,
        attributes: '' as string,
      }]
    }

    return variants.map((variant: ProductVariant) => {
      const attrStr = (variant.attribute_values ?? [])
        .map((av) => `${av.attribute?.name ?? av.attribute_id}:${av.value}`)
        .join('; ')

      return {
        product_name: product.name,
        product_sku: product.sku,
        category: product.category?.name ?? '',
        description: product.description ?? '',
        ai_product_code: product.ai_product_code ?? '',
        is_active: product.is_active,
        variant_sku: variant.sku,
        price: variant.price as string | number,
        cost_price: (variant.cost_price ?? '') as string | number,
        barcode: variant.barcode ?? '',
        weight: (variant.weight ?? '') as string | number,
        attributes: attrStr,
      }
    })
  })
}

/**
 * Column headers for the CSV export.
 * Must match the keys in productsToCSVRows output.
 */
export const CSV_PRODUCT_HEADERS = [
  'product_name',
  'product_sku',
  'category',
  'description',
  'ai_product_code',
  'is_active',
  'variant_sku',
  'price',
  'cost_price',
  'barcode',
  'weight',
  'attributes',
] as const
