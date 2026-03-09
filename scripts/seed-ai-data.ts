/**
 * AI Feature Seed Script
 * ======================
 * Seeds realistic test data for: Sales Forecast, Risk Detection,
 * Recommendations, and Expiry Prediction AI features.
 *
 * Reference date: 2026-03-09
 *
 * Run with:
 *   SUPABASE_SERVICE_ROLE_KEY=<key> npx tsx scripts/seed-ai-data.ts
 */

import { createClient } from '@supabase/supabase-js'

const SUPABASE_URL = 'https://uczkxgksazefkjmvbkqp.supabase.co'
const SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY
const ANON_KEY =
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InVjemt4Z2tzYXplZmtqbXZia3FwIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzI5MDY5NTQsImV4cCI6MjA4ODQ4Mjk1NH0.N08iz8sPVGIA9piG7HAD3SjKfxezVp555GB6vO11ORQ'

if (!SERVICE_ROLE_KEY) {
  console.error('❌ SUPABASE_SERVICE_ROLE_KEY not set. RLS will block inserts.')
  process.exit(1)
}

const supabase = createClient(SUPABASE_URL, SERVICE_ROLE_KEY ?? ANON_KEY, {
  auth: { persistSession: false },
})

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------
const TODAY = new Date('2026-03-09')

const PRODUCTS = [
  { code: '85123A', name: 'WHITE HANGING HEART T-LIGHT HOLDER', price: 2.95 },
  { code: '22423',  name: 'WHITE METAL LANTERN',                 price: 3.95 },
  { code: '85099B', name: 'CREAM CUPID HEARTS COAT HANGER',      price: 1.65 },
  { code: '21731',  name: 'KNITTED UNION FLAG HOT WATER BOTTLE', price: 3.39 },
  { code: '22197',  name: 'RED WOOLLY HOTTIE WHITE HEART',       price: 3.39 },
  { code: '47566',  name: 'SET 7 BABUSHKA NESTING BOXES',        price: 7.65 },
  { code: '84347',  name: 'GLASS STAR FROSTED T-LIGHT HOLDER',   price: 1.65 },
  { code: '22752',  name: 'ASSORTED COLOUR BIRD ORNAMENT',       price: 1.25 },
] as const

// Daily sold range [min, extra] per product
const DAILY_SOLD_RANGES: [number, number][] = [
  [40, 41], // 85123A — high volume
  [20, 21], // 22423
  [20, 26], // 85099B
  [15, 21], // 21731
  [15, 21], // 22197
  [10, 16], // 47566
  [20, 21], // 84347
  [5,  6],  // 22752 — low volume
]

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------
function dateOffset(base: Date, days: number): string {
  const d = new Date(base)
  d.setDate(d.getDate() + days)
  return d.toISOString().split('T')[0]
}

function deterministicRand(seed: string, range: number): number {
  let h = 5381
  for (let i = 0; i < seed.length; i++) {
    h = ((h << 5) + h) ^ seed.charCodeAt(i)
    h = h >>> 0
  }
  return h % range
}

function round2(n: number): number {
  return Math.round(n * 100) / 100
}

// ---------------------------------------------------------------------------
// Main
// ---------------------------------------------------------------------------
async function seed() {
  console.log('=== AI Feature Seed Script ===\n')

  // ── 1. Discover tenant ─────────────────────────────────────────────────────
  const { data: tenants, error: tErr } = await supabase
    .from('tenants').select('id, name').limit(5)
  if (tErr) throw new Error(`Failed to query tenants: ${tErr.message}`)
  if (!tenants?.length) throw new Error('No tenant found.')

  const tenantId: string = tenants[0].id
  console.log(`Tenant: "${tenants[0].name}" (${tenantId})`)

  // ── 2. Discover profile ────────────────────────────────────────────────────
  const { data: profiles, error: pErr } = await supabase
    .from('profiles').select('id, full_name').eq('tenant_id', tenantId).limit(1)
  if (pErr) throw new Error(`Failed to query profiles: ${pErr.message}`)
  if (!profiles?.length) throw new Error('No profile found.')

  const profileId: string = profiles[0].id
  console.log(`Profile: "${profiles[0].full_name}" (${profileId})`)

  // ── 3. Discover warehouse ──────────────────────────────────────────────────
  let warehouseId: string
  const { data: warehouses } = await supabase
    .from('warehouses').select('id, name, is_default')
    .eq('tenant_id', tenantId).eq('is_active', true).limit(5)

  const defaultWh = warehouses?.find((w: any) => w.is_default) ?? warehouses?.[0]
  if (defaultWh) {
    warehouseId = defaultWh.id
    console.log(`Warehouse: "${defaultWh.name}" (${warehouseId})`)
  } else {
    const { data: newWh, error: whErr } = await supabase
      .from('warehouses')
      .insert({ tenant_id: tenantId, name: 'Main Warehouse', is_active: true, is_default: true })
      .select('id').single()
    if (whErr) throw new Error(`Failed to create warehouse: ${whErr.message}`)
    warehouseId = newWh.id
    console.log(`Warehouse created: "Main Warehouse" (${warehouseId})`)
  }

  // ── 4. Discover category ───────────────────────────────────────────────────
  let categoryId: string | null = null
  const { data: categories } = await supabase
    .from('categories').select('id, name').eq('tenant_id', tenantId).limit(1)
  if (categories?.length) {
    categoryId = categories[0].id
    console.log(`Category: "${categories[0].name}" (${categoryId})`)
  }

  // ── 5. Upsert products + variants ─────────────────────────────────────────
  console.log('\n--- Products & Variants ---')
  const variantIds: string[] = []

  for (let idx = 0; idx < PRODUCTS.length; idx++) {
    const prod = PRODUCTS[idx]

    // Check existing product
    const { data: existing } = await supabase
      .from('products').select('id')
      .eq('tenant_id', tenantId).eq('ai_product_code', prod.code).limit(1)

    let productId: string
    if (existing?.length) {
      productId = existing[0].id
      console.log(`  [skip] Product ${prod.code} exists (${productId})`)
    } else {
      const row: any = {
        tenant_id: tenantId,
        name: prod.name,
        sku: prod.code,
        ai_product_code: prod.code,
        is_active: true,
      }
      if (categoryId) row.category_id = categoryId

      const { data: newProd, error: prodErr } = await supabase
        .from('products').insert(row).select('id').single()
      if (prodErr) throw new Error(`Failed to insert product ${prod.code}: ${prodErr.message}`)
      productId = newProd.id
      console.log(`  [new]  Product ${prod.code}: "${prod.name}" (${productId})`)
    }

    // Check existing variant
    const { data: existingVar } = await supabase
      .from('product_variants').select('id')
      .eq('product_id', productId).eq('tenant_id', tenantId).limit(1)

    let variantId: string
    if (existingVar?.length) {
      variantId = existingVar[0].id
      console.log(`  [skip] Variant for ${prod.code} exists (${variantId})`)
    } else {
      const { data: newVar, error: varErr } = await supabase
        .from('product_variants').insert({
          tenant_id: tenantId,
          product_id: productId,
          sku: `${prod.code}-DEF`,
          price: prod.price,
          cost_price: round2(prod.price * 0.55),
          is_active: true,
        }).select('id').single()
      if (varErr) throw new Error(`Failed to insert variant for ${prod.code}: ${varErr.message}`)
      variantId = newVar.id
      console.log(`  [new]  Variant for ${prod.code} (${variantId})`)
    }

    variantIds.push(variantId)
  }

  // ── 6. Daily product snapshots — 35 days ──────────────────────────────────
  console.log('\n--- Daily Product Snapshots (35 days x 8 products) ---')

  // Delete existing seed snapshots for these variants
  await supabase.from('daily_product_snapshots').delete()
    .eq('tenant_id', tenantId)
    .in('variant_id', variantIds)
    .gte('snapshot_date', dateOffset(TODAY, -35))
    .lte('snapshot_date', dateOffset(TODAY, -1))

  const snapshotRows: any[] = []
  for (let day = 1; day <= 35; day++) {
    const d = dateOffset(TODAY, -day)
    for (let vi = 0; vi < PRODUCTS.length; vi++) {
      const prod = PRODUCTS[vi]
      const [minSold, soldRange] = DAILY_SOLD_RANGES[vi]
      const sold = minSold + deterministicRand(`${d}:v${vi}`, soldRange)
      const revenue = round2(sold * prod.price)
      const cost = round2(revenue * 0.55)
      snapshotRows.push({
        tenant_id: tenantId,
        variant_id: variantIds[vi],
        warehouse_id: warehouseId,
        snapshot_date: d,
        quantity_sold: sold,
        revenue,
        cost,
        stock_level: Math.max(0, 200 - sold * day),
      })
    }
  }

  let snapshotErrors = 0
  for (let i = 0; i < snapshotRows.length; i += 100) {
    const batch = snapshotRows.slice(i, i + 100)
    const { error } = await supabase.from('daily_product_snapshots')
      .upsert(batch, { onConflict: 'tenant_id,variant_id,warehouse_id,snapshot_date', ignoreDuplicates: true })
    if (error) { snapshotErrors++; console.warn(`  Snapshot batch warn: ${error.message}`) }
  }
  console.log(`  Inserted ${snapshotRows.length} snapshot rows (${snapshotErrors} batch errors)`)

  // ── 7. Sales history — 90 days ────────────────────────────────────────────
  console.log('\n--- Sales History (90 days) ---')

  // Remove previous seed sales
  const { data: existingSales } = await supabase
    .from('sales').select('id')
    .eq('tenant_id', tenantId)
    .like('invoice_number', 'SEED-%')
    .gte('created_at', dateOffset(TODAY, -91))

  if (existingSales?.length) {
    const saleIds = existingSales.map((s: any) => s.id)
    await supabase.from('sale_items').delete().in('sale_id', saleIds)
    await supabase.from('sales').delete().in('id', saleIds)
    console.log(`  Removed ${saleIds.length} existing seed sales`)
  }

  // Item configs: [variantIdx, price, chanceOfInclusion (1=always), qtyRange]
  const ITEM_CONFIGS = [
    { vi: 0, price: PRODUCTS[0].price, alwaysInclude: true,  qRange: 8 },
    { vi: 2, price: PRODUCTS[2].price, alwaysInclude: true,  qRange: 6 },
    { vi: 4, price: PRODUCTS[4].price, alwaysInclude: false, qRange: 5, chance: 2 },
    { vi: 5, price: PRODUCTS[5].price, alwaysInclude: false, qRange: 4, chance: 3 },
    { vi: 7, price: PRODUCTS[7].price, alwaysInclude: false, qRange: 10, chance: 4 },
  ]

  let totalSalesInserted = 0

  for (let day = 1; day <= 90; day++) {
    const d = dateOffset(TODAY, -day)
    const numSales = 3 + deterministicRand(`${d}:nsales`, 3) // 3-5

    for (let j = 0; j < numSales; j++) {
      const invoiceNum = `SEED-${d.replace(/-/g, '')}-${String(j + 1).padStart(3, '0')}`
      const saleCreatedAt = `${d}T${String(9 + j).padStart(2, '0')}:00:00+00:00`

      const lineItems: Array<{ vi: number; qty: number; price: number }> = []

      // Fixed items always included
      for (const cfg of ITEM_CONFIGS.filter(c => c.alwaysInclude)) {
        const qty = 1 + deterministicRand(`${d}:j${j}:vi${cfg.vi}`, cfg.qRange)
        lineItems.push({ vi: cfg.vi, qty, price: cfg.price })
      }

      // Conditional items
      for (const cfg of ITEM_CONFIGS.filter(c => !c.alwaysInclude)) {
        const roll = deterministicRand(`${d}:j${j}:roll${cfg.vi}`, cfg.chance!)
        if (roll === 0) {
          const qty = 1 + deterministicRand(`${d}:j${j}:qty${cfg.vi}`, cfg.qRange)
          lineItems.push({ vi: cfg.vi, qty, price: cfg.price })
        }
      }

      // Alternate lantern vs glass star per sale
      const altIdx = j % 2 === 0 ? 1 : 6
      const altQty = 1 + deterministicRand(`${d}:j${j}:alt${altIdx}`, 5)
      lineItems.push({ vi: altIdx, qty: altQty, price: PRODUCTS[altIdx].price })

      const grandTotal = round2(lineItems.reduce((sum, item) => sum + item.qty * item.price, 0))

      const { data: sale, error: sErr } = await supabase
        .from('sales').insert({
          tenant_id: tenantId,
          invoice_number: invoiceNum,
          profile_id: profileId,
          warehouse_id: warehouseId,
          subtotal: grandTotal,
          tax_amount: 0,
          discount_amount: 0,
          total: grandTotal,
          status: 'completed',
          created_at: saleCreatedAt,
        }).select('id').single()

      if (sErr) { console.warn(`  Sale ${invoiceNum} skipped: ${sErr.message}`); continue }

      const saleItemRows = lineItems.map(item => ({
        sale_id: sale.id,
        variant_id: variantIds[item.vi],
        quantity: item.qty,
        unit_price: item.price,
        cost_price: round2(item.price * 0.55),
        discount: 0,
        line_total: round2(item.qty * item.price),
      }))

      const { error: siErr } = await supabase.from('sale_items').insert(saleItemRows)
      if (siErr) console.warn(`  Sale items for ${invoiceNum}: ${siErr.message}`)

      totalSalesInserted++
    }
  }

  console.log(`  Inserted ${totalSalesInserted} sales`)

  // ── 8. Inventory batches with expiry dates ─────────────────────────────────
  console.log('\n--- Inventory Batches (expiry prediction data) ---')

  await supabase.from('inventory_batches').delete()
    .eq('tenant_id', tenantId).like('batch_number', 'SEED-BATCH-%')

  const EXPIRY_BATCHES = [
    { vi: 0, batchNum: 'SEED-BATCH-001', qty: 500, remaining: 320, expOffset: +4,  recOffset: -30 }, // IMMEDIATE
    { vi: 1, batchNum: 'SEED-BATCH-002', qty: 300, remaining: 210, expOffset: +15, recOffset: -30 }, // SHORT_TERM
    { vi: 2, batchNum: 'SEED-BATCH-003', qty: 400, remaining: 280, expOffset: +45, recOffset: -20 }, // LONG_TERM
    { vi: 3, batchNum: 'SEED-BATCH-004', qty: 250, remaining: 160, expOffset: +6,  recOffset: -25 }, // IMMEDIATE
    { vi: 4, batchNum: 'SEED-BATCH-005', qty: 350, remaining: 240, expOffset: +25, recOffset: -15 }, // SHORT_TERM
  ]

  const batchRows = EXPIRY_BATCHES.map(b => ({
    tenant_id: tenantId,
    variant_id: variantIds[b.vi],
    warehouse_id: warehouseId,
    batch_number: b.batchNum,
    quantity_received: b.qty,
    quantity_remaining: b.remaining,
    cost_per_unit: round2(PRODUCTS[b.vi].price * 0.55),
    expiry_date: dateOffset(TODAY, b.expOffset),
    received_at: dateOffset(TODAY, b.recOffset),
  }))

  const { error: batchErr } = await supabase.from('inventory_batches').insert(batchRows)
  if (batchErr) throw new Error(`Failed to insert batches: ${batchErr.message}`)

  console.log('  Inserted 5 expiry batches:')
  EXPIRY_BATCHES.forEach(b => {
    const label = b.expOffset <= 7 ? 'IMMEDIATE' : b.expOffset <= 30 ? 'SHORT_TERM' : 'LONG_TERM'
    console.log(`    ${b.batchNum} → ${PRODUCTS[b.vi].code} — expires ${dateOffset(TODAY, b.expOffset)} (${label})`)
  })

  // ── 9. Stock movements — 30 days for expiry batches ───────────────────────
  console.log('\n--- Stock Movements (30 days x 5 expiry batches) ---')

  await supabase.from('stock_movements').delete()
    .eq('tenant_id', tenantId).like('notes', 'SEED-EXPIRY-%')

  const MOVEMENT_RANGES: [number, number][] = [
    [5, 8], [3, 6], [4, 7], [2, 5], [3, 6],
  ]

  const movementRows: any[] = []
  for (let day = 1; day <= 30; day++) {
    const d = dateOffset(TODAY, -day)
    for (let bi = 0; bi < EXPIRY_BATCHES.length; bi++) {
      const [minQ, qRange] = MOVEMENT_RANGES[bi]
      const qty = -(minQ + deterministicRand(`${d}:sm${bi}`, qRange)) // negative = stock out
      movementRows.push({
        tenant_id: tenantId,
        variant_id: variantIds[EXPIRY_BATCHES[bi].vi],
        warehouse_id: warehouseId,
        type: 'sale_out',
        quantity: qty,
        notes: `SEED-EXPIRY-B${bi + 1}`,
        performed_by: profileId,
        created_at: `${d}T12:00:00+00:00`,
      })
    }
  }

  let movErr = 0
  for (let i = 0; i < movementRows.length; i += 50) {
    const { error } = await supabase.from('stock_movements').insert(movementRows.slice(i, i + 50))
    if (error) { movErr++; console.warn(`  Movement batch warn: ${error.message}`) }
  }
  console.log(`  Inserted ${movementRows.length} stock movement rows (${movErr} batch errors)`)

  // ── 10. Done ───────────────────────────────────────────────────────────────
  console.log('\n=== SEED COMPLETE ===')
  console.log(`Tenant:          ${tenantId}`)
  console.log(`Profile:         ${profileId}`)
  console.log(`Warehouse:       ${warehouseId}`)
  console.log('Products:        8 (with ai_product_code)')
  console.log('Snapshots:       280 rows (35 days × 8 variants)')
  console.log(`Sales:           ~${totalSalesInserted} records (90 days)`)
  console.log('Expiry batches:  5 (2× IMMEDIATE, 2× SHORT_TERM, 1× LONG_TERM)')
  console.log('Stock moves:     150 rows')
  console.log()
  console.log('AI codes to test:')
  console.log('  Forecast:       POST /api/forecast (use product 85123A)')
  console.log('  Risk:           GET  /api/risk/product/85123A')
  console.log('  Recommend:      GET  /api/recommend/both/85123A')
}

seed().catch(err => {
  console.error('\nSeed failed:', err.message)
  process.exit(1)
})
