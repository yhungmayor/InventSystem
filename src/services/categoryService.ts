import { supabase } from '@/lib/supabase'
import { useAuthStore } from '@/stores/authStore'
import { logAudit } from '@/lib/auditLog'
import type { Category } from '@/types'
import type { CategoryFormData } from '@/lib/validations'

/**
 * Category service — all CRUD operations for categories.
 *
 * RLS on the categories table ensures all queries are automatically
 * scoped to the current user's tenant_id. No need to pass tenant_id
 * explicitly — Supabase handles it via the JWT claim.
 *
 * Categories are hierarchical: a category can have a parent_id pointing
 * to another category. Max depth enforced by UI (2 levels) not DB.
 */
export const categoryService = {
  /**
   * Fetch all categories for this tenant, ordered by sort_order then name.
   * Returns flat list — caller builds tree if needed (see buildCategoryTree).
   */
  async getAll(): Promise<Category[]> {
    const { data, error } = await supabase
      .from('categories')
      .select('*')
      .order('sort_order', { ascending: true })
      .order('name', { ascending: true })

    if (error) throw new Error(error.message)
    return data as Category[]
  },

  /**
   * Create a new category.
   */
  async create(values: CategoryFormData): Promise<Category> {
    const { data, error } = await supabase
      .from('categories')
      .insert({
        name: values.name,
        parent_id: values.parent_id ?? null,
        sort_order: 0,
        tenant_id: useAuthStore.getState().profile!.tenant_id,
      })
      .select()
      .single()

    if (error) throw new Error(error.message)
    logAudit({ action: 'create', entityType: 'category', entityId: (data as Category).id, newValues: { name: values.name, parent_id: values.parent_id ?? null } })
    return data as Category
  },

  /**
   * Update a category's name or parent.
   */
  async update(id: string, values: Partial<CategoryFormData>): Promise<Category> {
    const { data, error } = await supabase
      .from('categories')
      .update({ ...values, updated_at: new Date().toISOString() })
      .eq('id', id)
      .select()
      .single()

    if (error) throw new Error(error.message)
    logAudit({ action: 'update', entityType: 'category', entityId: id, newValues: values })
    return data as Category
  },

  /**
   * Delete a category. Will fail if any products are assigned to it
   * (FK constraint). Caller should check first via countProducts.
   */
  async delete(id: string): Promise<void> {
    const { error } = await supabase
      .from('categories')
      .delete()
      .eq('id', id)

    if (error) throw new Error(error.message)
    logAudit({ action: 'delete', entityType: 'category', entityId: id })
  },

  /**
   * Update sort_order for multiple categories in sequence.
   * Used by drag-and-drop reorder on the settings page.
   * Updates are done in parallel.
   */
  async reorder(updates: { id: string; sort_order: number }[]): Promise<void> {
    await Promise.all(
      updates.map(({ id, sort_order }) =>
        supabase
          .from('categories')
          .update({ sort_order, updated_at: new Date().toISOString() })
          .eq('id', id)
      )
    )
  },

  /**
   * Count how many products use a given category.
   * Used before delete to show a warning if > 0.
   */
  async countProducts(categoryId: string): Promise<number> {
    const { count, error } = await supabase
      .from('products')
      .select('id', { count: 'exact', head: true })
      .eq('category_id', categoryId)

    if (error) throw new Error(error.message)
    return count ?? 0
  },
}

// =============================================================================
// Tree utilities (pure functions, no Supabase calls)
// =============================================================================

export interface CategoryTreeNode extends Category {
  children: CategoryTreeNode[]
}

/**
 * Convert a flat array of categories into a nested tree.
 *
 * Input:  [{ id: '1', parent_id: null }, { id: '2', parent_id: '1' }]
 * Output: [{ id: '1', children: [{ id: '2', children: [] }] }]
 */
export function buildCategoryTree(categories: Category[]): CategoryTreeNode[] {
  const map = new Map<string, CategoryTreeNode>()
  for (const cat of categories) {
    map.set(cat.id, { ...cat, children: [] })
  }

  const roots: CategoryTreeNode[] = []
  for (const cat of map.values()) {
    if (cat.parent_id && map.has(cat.parent_id)) {
      map.get(cat.parent_id)!.children.push(cat)
    } else {
      roots.push(cat)
    }
  }
  return roots
}

/**
 * Flatten a category tree back into a list.
 * Useful for rendering a select with indented options.
 * Returns items in depth-first order with a `depth` field for indentation.
 */
export function flattenCategoryTree(
  nodes: CategoryTreeNode[],
  depth = 0
): (Category & { depth: number })[] {
  return nodes.flatMap((node) => [
    { ...node, depth },
    ...flattenCategoryTree(node.children, depth + 1),
  ])
}
