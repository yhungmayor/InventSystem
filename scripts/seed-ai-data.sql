-- =============================================================================
-- AI Feature Seed Script
-- Run this in: https://supabase.com/dashboard/project/uczkxgksazefkjmvbkqp/sql
-- Reference date: 2026-03-09
-- Purpose: Seed data for Sales Forecast, Risk Detection, Recommendations,
--          and Expiry Prediction AI features.
-- =============================================================================

-- Step 0: Discover existing tenant / profile / warehouse / category
-- (Run this block first to see what exists, then run the rest)
DO $$
DECLARE
  v_tenant_id      UUID;
  v_cashier_id     UUID;
  v_warehouse_id   UUID;
  v_category_id    UUID;

  -- Product / variant IDs
  v_p1 UUID; v_v1 UUID;   -- 85123A  WHITE HANGING HEART T-LIGHT HOLDER
  v_p2 UUID; v_v2 UUID;   -- 22423   WHITE METAL LANTERN
  v_p3 UUID; v_v3 UUID;   -- 85099B  CREAM CUPID HEARTS COAT HANGER
  v_p4 UUID; v_v4 UUID;   -- 21731   KNITTED UNION FLAG HOT WATER BOTTLE
  v_p5 UUID; v_v5 UUID;   -- 22197   RED WOOLLY HOTTIE WHITE HEART
  v_p6 UUID; v_v6 UUID;   -- 47566   SET 7 BABUSHKA NESTING BOXES
  v_p7 UUID; v_v7 UUID;   -- 84347   GLASS STAR FROSTED T-LIGHT HOLDER
  v_p8 UUID; v_v8 UUID;   -- 22752   ASSORTED COLOUR BIRD ORNAMENT

  -- Pricing
  p1_price NUMERIC := 2.95;
  p2_price NUMERIC := 3.95;
  p3_price NUMERIC := 1.65;
  p4_price NUMERIC := 3.39;
  p5_price NUMERIC := 3.39;
  p6_price NUMERIC := 7.65;
  p7_price NUMERIC := 1.65;
  p8_price NUMERIC := 1.25;

  v_today     DATE := '2026-03-09';
  v_sale_id   UUID;
  v_inv_num   TEXT;
  d           DATE;
  i           INTEGER;
  j           INTEGER;
  v_qty       INTEGER;
  v_total     NUMERIC;
  v_line      NUMERIC;

  -- For snapshot loop
  v_sold      INTEGER;
  v_stock     INTEGER;
  v_revenue   NUMERIC;

  -- Batch IDs
  v_batch1 UUID; v_batch2 UUID; v_batch3 UUID; v_batch4 UUID; v_batch5 UUID;

  -- Variants array helpers
  type_prices NUMERIC[];
  variant_ids UUID[];

BEGIN
  -- -------------------------------------------------------------------------
  -- 1. Discover tenant
  -- -------------------------------------------------------------------------
  SELECT id INTO v_tenant_id FROM public.tenants ORDER BY created_at LIMIT 1;
  IF v_tenant_id IS NULL THEN
    RAISE EXCEPTION 'No tenant found. Please create a tenant first via the app signup flow.';
  END IF;
  RAISE NOTICE 'Using tenant_id: %', v_tenant_id;

  -- -------------------------------------------------------------------------
  -- 2. Discover cashier profile
  -- -------------------------------------------------------------------------
  SELECT id INTO v_cashier_id
  FROM public.profiles
  WHERE tenant_id = v_tenant_id
  ORDER BY created_at
  LIMIT 1;
  IF v_cashier_id IS NULL THEN
    RAISE EXCEPTION 'No profile found for tenant %. Complete the onboarding flow first.', v_tenant_id;
  END IF;
  RAISE NOTICE 'Using cashier_id: %', v_cashier_id;

  -- -------------------------------------------------------------------------
  -- 3. Discover or create default warehouse
  -- -------------------------------------------------------------------------
  SELECT id INTO v_warehouse_id
  FROM public.warehouses
  WHERE tenant_id = v_tenant_id AND is_default = true
  LIMIT 1;

  IF v_warehouse_id IS NULL THEN
    SELECT id INTO v_warehouse_id
    FROM public.warehouses
    WHERE tenant_id = v_tenant_id AND is_active = true
    LIMIT 1;
  END IF;

  IF v_warehouse_id IS NULL THEN
    v_warehouse_id := gen_random_uuid();
    INSERT INTO public.warehouses (id, tenant_id, name, is_active, is_default)
    VALUES (v_warehouse_id, v_tenant_id, 'Main Warehouse', true, true)
    ON CONFLICT DO NOTHING;
  END IF;
  RAISE NOTICE 'Using warehouse_id: %', v_warehouse_id;

  -- -------------------------------------------------------------------------
  -- 4. Discover or create a category
  -- -------------------------------------------------------------------------
  SELECT id INTO v_category_id
  FROM public.categories
  WHERE tenant_id = v_tenant_id
  ORDER BY created_at
  LIMIT 1;

  IF v_category_id IS NULL THEN
    v_category_id := gen_random_uuid();
    INSERT INTO public.categories (id, tenant_id, name, description)
    VALUES (v_category_id, v_tenant_id, 'Home & Gifts', 'Decorative home accessories and gifts')
    ON CONFLICT DO NOTHING;
  END IF;
  RAISE NOTICE 'Using category_id: %', v_category_id;

  -- -------------------------------------------------------------------------
  -- 5. Upsert products (skip if ai_product_code already exists for tenant)
  -- -------------------------------------------------------------------------

  -- Product 1: 85123A
  SELECT p.id, pv.id INTO v_p1, v_v1
  FROM public.products p
  JOIN public.product_variants pv ON pv.product_id = p.id AND pv.tenant_id = p.tenant_id
  WHERE p.tenant_id = v_tenant_id AND p.ai_product_code = '85123A'
  LIMIT 1;

  IF v_p1 IS NULL THEN
    v_p1 := gen_random_uuid();
    INSERT INTO public.products (id, tenant_id, category_id, name, sku, ai_product_code, is_active)
    VALUES (v_p1, v_tenant_id, v_category_id,
            'WHITE HANGING HEART T-LIGHT HOLDER', '85123A', '85123A', true);
    v_v1 := gen_random_uuid();
    INSERT INTO public.product_variants
      (id, tenant_id, product_id, sku, name, cost_price, selling_price, stock_level, reorder_level, is_active)
    VALUES (v_v1, v_tenant_id, v_p1, '85123A-DEF', 'Default',
            ROUND(p1_price * 0.55, 2), p1_price, 200, 50, true);
  END IF;
  RAISE NOTICE 'Product 85123A: product=% variant=%', v_p1, v_v1;

  -- Product 2: 22423
  SELECT p.id, pv.id INTO v_p2, v_v2
  FROM public.products p
  JOIN public.product_variants pv ON pv.product_id = p.id AND pv.tenant_id = p.tenant_id
  WHERE p.tenant_id = v_tenant_id AND p.ai_product_code = '22423'
  LIMIT 1;

  IF v_p2 IS NULL THEN
    v_p2 := gen_random_uuid();
    INSERT INTO public.products (id, tenant_id, category_id, name, sku, ai_product_code, is_active)
    VALUES (v_p2, v_tenant_id, v_category_id,
            'WHITE METAL LANTERN', '22423', '22423', true);
    v_v2 := gen_random_uuid();
    INSERT INTO public.product_variants
      (id, tenant_id, product_id, sku, name, cost_price, selling_price, stock_level, reorder_level, is_active)
    VALUES (v_v2, v_tenant_id, v_p2, '22423-DEF', 'Default',
            ROUND(p2_price * 0.55, 2), p2_price, 200, 30, true);
  END IF;
  RAISE NOTICE 'Product 22423: product=% variant=%', v_p2, v_v2;

  -- Product 3: 85099B
  SELECT p.id, pv.id INTO v_p3, v_v3
  FROM public.products p
  JOIN public.product_variants pv ON pv.product_id = p.id AND pv.tenant_id = p.tenant_id
  WHERE p.tenant_id = v_tenant_id AND p.ai_product_code = '85099B'
  LIMIT 1;

  IF v_p3 IS NULL THEN
    v_p3 := gen_random_uuid();
    INSERT INTO public.products (id, tenant_id, category_id, name, sku, ai_product_code, is_active)
    VALUES (v_p3, v_tenant_id, v_category_id,
            'CREAM CUPID HEARTS COAT HANGER', '85099B', '85099B', true);
    v_v3 := gen_random_uuid();
    INSERT INTO public.product_variants
      (id, tenant_id, product_id, sku, name, cost_price, selling_price, stock_level, reorder_level, is_active)
    VALUES (v_v3, v_tenant_id, v_p3, '85099B-DEF', 'Default',
            ROUND(p3_price * 0.55, 2), p3_price, 200, 30, true);
  END IF;
  RAISE NOTICE 'Product 85099B: product=% variant=%', v_p3, v_v3;

  -- Product 4: 21731
  SELECT p.id, pv.id INTO v_p4, v_v4
  FROM public.products p
  JOIN public.product_variants pv ON pv.product_id = p.id AND pv.tenant_id = p.tenant_id
  WHERE p.tenant_id = v_tenant_id AND p.ai_product_code = '21731'
  LIMIT 1;

  IF v_p4 IS NULL THEN
    v_p4 := gen_random_uuid();
    INSERT INTO public.products (id, tenant_id, category_id, name, sku, ai_product_code, is_active)
    VALUES (v_p4, v_tenant_id, v_category_id,
            'KNITTED UNION FLAG HOT WATER BOTTLE', '21731', '21731', true);
    v_v4 := gen_random_uuid();
    INSERT INTO public.product_variants
      (id, tenant_id, product_id, sku, name, cost_price, selling_price, stock_level, reorder_level, is_active)
    VALUES (v_v4, v_tenant_id, v_p4, '21731-DEF', 'Default',
            ROUND(p4_price * 0.55, 2), p4_price, 200, 20, true);
  END IF;
  RAISE NOTICE 'Product 21731: product=% variant=%', v_p4, v_v4;

  -- Product 5: 22197
  SELECT p.id, pv.id INTO v_p5, v_v5
  FROM public.products p
  JOIN public.product_variants pv ON pv.product_id = p.id AND pv.tenant_id = p.tenant_id
  WHERE p.tenant_id = v_tenant_id AND p.ai_product_code = '22197'
  LIMIT 1;

  IF v_p5 IS NULL THEN
    v_p5 := gen_random_uuid();
    INSERT INTO public.products (id, tenant_id, category_id, name, sku, ai_product_code, is_active)
    VALUES (v_p5, v_tenant_id, v_category_id,
            'RED WOOLLY HOTTIE WHITE HEART', '22197', '22197', true);
    v_v5 := gen_random_uuid();
    INSERT INTO public.product_variants
      (id, tenant_id, product_id, sku, name, cost_price, selling_price, stock_level, reorder_level, is_active)
    VALUES (v_v5, v_tenant_id, v_p5, '22197-DEF', 'Default',
            ROUND(p5_price * 0.55, 2), p5_price, 200, 20, true);
  END IF;
  RAISE NOTICE 'Product 22197: product=% variant=%', v_p5, v_v5;

  -- Product 6: 47566
  SELECT p.id, pv.id INTO v_p6, v_v6
  FROM public.products p
  JOIN public.product_variants pv ON pv.product_id = p.id AND pv.tenant_id = p.tenant_id
  WHERE p.tenant_id = v_tenant_id AND p.ai_product_code = '47566'
  LIMIT 1;

  IF v_p6 IS NULL THEN
    v_p6 := gen_random_uuid();
    INSERT INTO public.products (id, tenant_id, category_id, name, sku, ai_product_code, is_active)
    VALUES (v_p6, v_tenant_id, v_category_id,
            'SET 7 BABUSHKA NESTING BOXES', '47566', '47566', true);
    v_v6 := gen_random_uuid();
    INSERT INTO public.product_variants
      (id, tenant_id, product_id, sku, name, cost_price, selling_price, stock_level, reorder_level, is_active)
    VALUES (v_v6, v_tenant_id, v_p6, '47566-DEF', 'Default',
            ROUND(p6_price * 0.55, 2), p6_price, 200, 15, true);
  END IF;
  RAISE NOTICE 'Product 47566: product=% variant=%', v_p6, v_v6;

  -- Product 7: 84347
  SELECT p.id, pv.id INTO v_p7, v_v7
  FROM public.products p
  JOIN public.product_variants pv ON pv.product_id = p.id AND pv.tenant_id = p.tenant_id
  WHERE p.tenant_id = v_tenant_id AND p.ai_product_code = '84347'
  LIMIT 1;

  IF v_p7 IS NULL THEN
    v_p7 := gen_random_uuid();
    INSERT INTO public.products (id, tenant_id, category_id, name, sku, ai_product_code, is_active)
    VALUES (v_p7, v_tenant_id, v_category_id,
            'GLASS STAR FROSTED T-LIGHT HOLDER', '84347', '84347', true);
    v_v7 := gen_random_uuid();
    INSERT INTO public.product_variants
      (id, tenant_id, product_id, sku, name, cost_price, selling_price, stock_level, reorder_level, is_active)
    VALUES (v_v7, v_tenant_id, v_p7, '84347-DEF', 'Default',
            ROUND(p7_price * 0.55, 2), p7_price, 200, 25, true);
  END IF;
  RAISE NOTICE 'Product 84347: product=% variant=%', v_p7, v_v7;

  -- Product 8: 22752
  SELECT p.id, pv.id INTO v_p8, v_v8
  FROM public.products p
  JOIN public.product_variants pv ON pv.product_id = p.id AND pv.tenant_id = p.tenant_id
  WHERE p.tenant_id = v_tenant_id AND p.ai_product_code = '22752'
  LIMIT 1;

  IF v_p8 IS NULL THEN
    v_p8 := gen_random_uuid();
    INSERT INTO public.products (id, tenant_id, category_id, name, sku, ai_product_code, is_active)
    VALUES (v_p8, v_tenant_id, v_category_id,
            'ASSORTED COLOUR BIRD ORNAMENT', '22752', '22752', true);
    v_v8 := gen_random_uuid();
    INSERT INTO public.product_variants
      (id, tenant_id, product_id, sku, name, cost_price, selling_price, stock_level, reorder_level, is_active)
    VALUES (v_v8, v_tenant_id, v_p8, '22752-DEF', 'Default',
            ROUND(p8_price * 0.55, 2), p8_price, 200, 20, true);
  END IF;
  RAISE NOTICE 'Product 22752: product=% variant=%', v_p8, v_v8;

  -- -------------------------------------------------------------------------
  -- 6. Daily product snapshots (35 days: today-35 to today-1)
  --    Uses deterministic pseudo-random based on day offset + variant position
  -- -------------------------------------------------------------------------
  -- Clear existing snapshots for these variants to avoid PK conflicts
  DELETE FROM public.daily_product_snapshots
  WHERE tenant_id = v_tenant_id
    AND variant_id IN (v_v1, v_v2, v_v3, v_v4, v_v5, v_v6, v_v7, v_v8)
    AND snapshot_date BETWEEN v_today - 35 AND v_today - 1;

  FOR i IN 1..35 LOOP
    d := v_today - i;  -- day = today-35 to today-1

    -- v1: 85123A  — high volume 40–80/day
    v_sold := 40 + (abs(hashtext(d::text || 'v1')) % 41);
    v_stock := GREATEST(0, 200 - v_sold * i);
    v_revenue := v_sold * p1_price;
    INSERT INTO public.daily_product_snapshots
      (tenant_id, variant_id, warehouse_id, snapshot_date, quantity_sold, revenue, cost, stock_level)
    VALUES (v_tenant_id, v_v1, v_warehouse_id, d, v_sold, v_revenue,
            ROUND(v_revenue * 0.55, 2), v_stock)
    ON CONFLICT (tenant_id, variant_id, warehouse_id, snapshot_date) DO NOTHING;

    -- v2: 22423  — medium 20–40/day
    v_sold := 20 + (abs(hashtext(d::text || 'v2')) % 21);
    v_stock := GREATEST(0, 200 - v_sold * i);
    v_revenue := v_sold * p2_price;
    INSERT INTO public.daily_product_snapshots
      (tenant_id, variant_id, warehouse_id, snapshot_date, quantity_sold, revenue, cost, stock_level)
    VALUES (v_tenant_id, v_v2, v_warehouse_id, d, v_sold, v_revenue,
            ROUND(v_revenue * 0.55, 2), v_stock)
    ON CONFLICT (tenant_id, variant_id, warehouse_id, snapshot_date) DO NOTHING;

    -- v3: 85099B  — medium 20–45/day
    v_sold := 20 + (abs(hashtext(d::text || 'v3')) % 26);
    v_stock := GREATEST(0, 200 - v_sold * i);
    v_revenue := v_sold * p3_price;
    INSERT INTO public.daily_product_snapshots
      (tenant_id, variant_id, warehouse_id, snapshot_date, quantity_sold, revenue, cost, stock_level)
    VALUES (v_tenant_id, v_v3, v_warehouse_id, d, v_sold, v_revenue,
            ROUND(v_revenue * 0.55, 2), v_stock)
    ON CONFLICT (tenant_id, variant_id, warehouse_id, snapshot_date) DO NOTHING;

    -- v4: 21731  — medium 15–35/day
    v_sold := 15 + (abs(hashtext(d::text || 'v4')) % 21);
    v_stock := GREATEST(0, 200 - v_sold * i);
    v_revenue := v_sold * p4_price;
    INSERT INTO public.daily_product_snapshots
      (tenant_id, variant_id, warehouse_id, snapshot_date, quantity_sold, revenue, cost, stock_level)
    VALUES (v_tenant_id, v_v4, v_warehouse_id, d, v_sold, v_revenue,
            ROUND(v_revenue * 0.55, 2), v_stock)
    ON CONFLICT (tenant_id, variant_id, warehouse_id, snapshot_date) DO NOTHING;

    -- v5: 22197  — medium 15–35/day
    v_sold := 15 + (abs(hashtext(d::text || 'v5')) % 21);
    v_stock := GREATEST(0, 200 - v_sold * i);
    v_revenue := v_sold * p5_price;
    INSERT INTO public.daily_product_snapshots
      (tenant_id, variant_id, warehouse_id, snapshot_date, quantity_sold, revenue, cost, stock_level)
    VALUES (v_tenant_id, v_v5, v_warehouse_id, d, v_sold, v_revenue,
            ROUND(v_revenue * 0.55, 2), v_stock)
    ON CONFLICT (tenant_id, variant_id, warehouse_id, snapshot_date) DO NOTHING;

    -- v6: 47566  — lower 10–25/day
    v_sold := 10 + (abs(hashtext(d::text || 'v6')) % 16);
    v_stock := GREATEST(0, 200 - v_sold * i);
    v_revenue := v_sold * p6_price;
    INSERT INTO public.daily_product_snapshots
      (tenant_id, variant_id, warehouse_id, snapshot_date, quantity_sold, revenue, cost, stock_level)
    VALUES (v_tenant_id, v_v6, v_warehouse_id, d, v_sold, v_revenue,
            ROUND(v_revenue * 0.55, 2), v_stock)
    ON CONFLICT (tenant_id, variant_id, warehouse_id, snapshot_date) DO NOTHING;

    -- v7: 84347  — medium 20–40/day
    v_sold := 20 + (abs(hashtext(d::text || 'v7')) % 21);
    v_stock := GREATEST(0, 200 - v_sold * i);
    v_revenue := v_sold * p7_price;
    INSERT INTO public.daily_product_snapshots
      (tenant_id, variant_id, warehouse_id, snapshot_date, quantity_sold, revenue, cost, stock_level)
    VALUES (v_tenant_id, v_v7, v_warehouse_id, d, v_sold, v_revenue,
            ROUND(v_revenue * 0.55, 2), v_stock)
    ON CONFLICT (tenant_id, variant_id, warehouse_id, snapshot_date) DO NOTHING;

    -- v8: 22752  — low 5–10/day
    v_sold := 5 + (abs(hashtext(d::text || 'v8')) % 6);
    v_stock := GREATEST(0, 200 - v_sold * i);
    v_revenue := v_sold * p8_price;
    INSERT INTO public.daily_product_snapshots
      (tenant_id, variant_id, warehouse_id, snapshot_date, quantity_sold, revenue, cost, stock_level)
    VALUES (v_tenant_id, v_v8, v_warehouse_id, d, v_sold, v_revenue,
            ROUND(v_revenue * 0.55, 2), v_stock)
    ON CONFLICT (tenant_id, variant_id, warehouse_id, snapshot_date) DO NOTHING;

  END LOOP;
  RAISE NOTICE 'Inserted daily_product_snapshots (35 days x 8 products = 280 rows)';

  -- -------------------------------------------------------------------------
  -- 7. Sales history — 90 days, 3-5 sales/day, 2-4 items each
  --    Delete existing seed sales first to avoid duplicates on re-run.
  -- -------------------------------------------------------------------------
  -- We tag seed sales with a note in invoice_number prefix "SEED-"
  -- On re-run, delete them first
  DELETE FROM public.sale_items
  WHERE sale_id IN (
    SELECT id FROM public.sales
    WHERE tenant_id = v_tenant_id
      AND invoice_number LIKE 'SEED-%'
      AND created_at >= (v_today - 91)::timestamptz
  );
  DELETE FROM public.sales
  WHERE tenant_id = v_tenant_id
    AND invoice_number LIKE 'SEED-%'
    AND created_at >= (v_today - 91)::timestamptz;

  FOR i IN 1..90 LOOP
    d := v_today - i;

    -- 3 to 5 sales per day (deterministic based on day)
    FOR j IN 1..( 3 + (abs(hashtext(d::text || 'nsales')) % 3) ) LOOP
      v_sale_id := gen_random_uuid();
      v_inv_num := 'SEED-' || TO_CHAR(d, 'YYYYMMDD') || '-' || LPAD(j::text, 3, '0');
      v_total := 0;

      INSERT INTO public.sales
        (id, tenant_id, invoice_number, cashier_id, warehouse_id,
         subtotal, tax_amount, discount_amount, grand_total, status, created_at)
      VALUES
        (v_sale_id, v_tenant_id, v_inv_num, v_cashier_id, v_warehouse_id,
         0, 0, 0, 0, 'completed', (d + INTERVAL '9 hours' + (j * INTERVAL '1 hour'))::timestamptz);

      -- Items: 2-4 per sale, pick variants deterministically
      -- Item 1 always present
      v_qty := 1 + (abs(hashtext(d::text || j::text || 'i1')) % 8);
      v_line := v_qty * p1_price;
      v_total := v_total + v_line;
      INSERT INTO public.sale_items (id, sale_id, variant_id, quantity, unit_price, discount_pct, line_total)
      VALUES (gen_random_uuid(), v_sale_id, v_v1, v_qty, p1_price, 0, v_line);

      -- Item 2 always present
      v_qty := 1 + (abs(hashtext(d::text || j::text || 'i2')) % 6);
      v_line := v_qty * p3_price;
      v_total := v_total + v_line;
      INSERT INTO public.sale_items (id, sale_id, variant_id, quantity, unit_price, discount_pct, line_total)
      VALUES (gen_random_uuid(), v_sale_id, v_v3, v_qty, p3_price, 0, v_line);

      -- Item 3: present if sale index is even or hashtext says so
      IF (abs(hashtext(d::text || j::text || 'i3')) % 2) = 0 THEN
        v_qty := 1 + (abs(hashtext(d::text || j::text || 'i3q')) % 5);
        v_line := v_qty * p5_price;
        v_total := v_total + v_line;
        INSERT INTO public.sale_items (id, sale_id, variant_id, quantity, unit_price, discount_pct, line_total)
        VALUES (gen_random_uuid(), v_sale_id, v_v5, v_qty, p5_price, 0, v_line);
      END IF;

      -- Item 4: occasional premium item (47566)
      IF (abs(hashtext(d::text || j::text || 'i4')) % 3) = 0 THEN
        v_qty := 1 + (abs(hashtext(d::text || j::text || 'i4q')) % 4);
        v_line := v_qty * p6_price;
        v_total := v_total + v_line;
        INSERT INTO public.sale_items (id, sale_id, variant_id, quantity, unit_price, discount_pct, line_total)
        VALUES (gen_random_uuid(), v_sale_id, v_v6, v_qty, p6_price, 0, v_line);
      END IF;

      -- Item 5: bird ornament (22752) sometimes
      IF (abs(hashtext(d::text || j::text || 'i5')) % 4) = 0 THEN
        v_qty := 1 + (abs(hashtext(d::text || j::text || 'i5q')) % 10);
        v_line := v_qty * p8_price;
        v_total := v_total + v_line;
        INSERT INTO public.sale_items (id, sale_id, variant_id, quantity, unit_price, discount_pct, line_total)
        VALUES (gen_random_uuid(), v_sale_id, v_v8, v_qty, p8_price, 0, v_line);
      END IF;

      -- Alternate between v2 (lantern) and v7 (glass star) for variety
      IF j % 2 = 0 THEN
        v_qty := 1 + (abs(hashtext(d::text || j::text || 'iv2')) % 5);
        v_line := v_qty * p2_price;
        v_total := v_total + v_line;
        INSERT INTO public.sale_items (id, sale_id, variant_id, quantity, unit_price, discount_pct, line_total)
        VALUES (gen_random_uuid(), v_sale_id, v_v2, v_qty, p2_price, 0, v_line);
      ELSE
        v_qty := 1 + (abs(hashtext(d::text || j::text || 'iv7')) % 5);
        v_line := v_qty * p7_price;
        v_total := v_total + v_line;
        INSERT INTO public.sale_items (id, sale_id, variant_id, quantity, unit_price, discount_pct, line_total)
        VALUES (gen_random_uuid(), v_sale_id, v_v7, v_qty, p7_price, 0, v_line);
      END IF;

      -- Update sale totals
      UPDATE public.sales
      SET subtotal = v_total, grand_total = v_total
      WHERE id = v_sale_id;

    END LOOP;
  END LOOP;
  RAISE NOTICE 'Inserted sales history (90 days, ~3-5 sales/day)';

  -- -------------------------------------------------------------------------
  -- 8. Inventory batches with expiry dates (for expiry prediction testing)
  -- -------------------------------------------------------------------------
  -- Clean up previous seed batches
  DELETE FROM public.inventory_batches
  WHERE tenant_id = v_tenant_id
    AND batch_number LIKE 'SEED-BATCH-%';

  -- Batch 1: 85123A — IMMEDIATE (today + 4 days)
  v_batch1 := gen_random_uuid();
  INSERT INTO public.inventory_batches
    (id, tenant_id, variant_id, warehouse_id, batch_number,
     quantity_received, quantity_remaining, cost_price, expiry_date, received_at, is_active)
  VALUES
    (v_batch1, v_tenant_id, v_v1, v_warehouse_id, 'SEED-BATCH-001',
     500, 320, ROUND(p1_price * 0.55, 2), v_today + 4, v_today - 30, true);

  -- Batch 2: 22423 — SHORT_TERM (today + 15 days)
  v_batch2 := gen_random_uuid();
  INSERT INTO public.inventory_batches
    (id, tenant_id, variant_id, warehouse_id, batch_number,
     quantity_received, quantity_remaining, cost_price, expiry_date, received_at, is_active)
  VALUES
    (v_batch2, v_tenant_id, v_v2, v_warehouse_id, 'SEED-BATCH-002',
     300, 210, ROUND(p2_price * 0.55, 2), v_today + 15, v_today - 30, true);

  -- Batch 3: 85099B — LONG_TERM (today + 45 days)
  v_batch3 := gen_random_uuid();
  INSERT INTO public.inventory_batches
    (id, tenant_id, variant_id, warehouse_id, batch_number,
     quantity_received, quantity_remaining, cost_price, expiry_date, received_at, is_active)
  VALUES
    (v_batch3, v_tenant_id, v_v3, v_warehouse_id, 'SEED-BATCH-003',
     400, 280, ROUND(p3_price * 0.55, 2), v_today + 45, v_today - 20, true);

  -- Batch 4: 21731 — IMMEDIATE (today + 6 days)
  v_batch4 := gen_random_uuid();
  INSERT INTO public.inventory_batches
    (id, tenant_id, variant_id, warehouse_id, batch_number,
     quantity_received, quantity_remaining, cost_price, expiry_date, received_at, is_active)
  VALUES
    (v_batch4, v_tenant_id, v_v4, v_warehouse_id, 'SEED-BATCH-004',
     250, 160, ROUND(p4_price * 0.55, 2), v_today + 6, v_today - 25, true);

  -- Batch 5: 22197 — SHORT_TERM (today + 25 days)
  v_batch5 := gen_random_uuid();
  INSERT INTO public.inventory_batches
    (id, tenant_id, variant_id, warehouse_id, batch_number,
     quantity_received, quantity_remaining, cost_price, expiry_date, received_at, is_active)
  VALUES
    (v_batch5, v_tenant_id, v_v5, v_warehouse_id, 'SEED-BATCH-005',
     350, 240, ROUND(p5_price * 0.55, 2), v_today + 25, v_today - 15, true);

  RAISE NOTICE 'Inserted 5 inventory batches with expiry dates';

  -- -------------------------------------------------------------------------
  -- 9. Stock movements — 30 days of sale_out movements for expiry batches
  -- -------------------------------------------------------------------------
  DELETE FROM public.stock_movements
  WHERE tenant_id = v_tenant_id
    AND notes LIKE 'SEED-EXPIRY-%';

  FOR i IN 1..30 LOOP
    d := v_today - i;

    -- Batch 1 variant (85123A): 5-12 units/day out
    v_qty := -(5 + (abs(hashtext(d::text || 'sm1')) % 8));
    INSERT INTO public.stock_movements
      (id, tenant_id, variant_id, warehouse_id, type, quantity, notes, created_at, created_by)
    VALUES (gen_random_uuid(), v_tenant_id, v_v1, v_warehouse_id,
            'sale_out', v_qty, 'SEED-EXPIRY-B1', d::timestamptz, v_cashier_id);

    -- Batch 2 variant (22423): 3-8 units/day out
    v_qty := -(3 + (abs(hashtext(d::text || 'sm2')) % 6));
    INSERT INTO public.stock_movements
      (id, tenant_id, variant_id, warehouse_id, type, quantity, notes, created_at, created_by)
    VALUES (gen_random_uuid(), v_tenant_id, v_v2, v_warehouse_id,
            'sale_out', v_qty, 'SEED-EXPIRY-B2', d::timestamptz, v_cashier_id);

    -- Batch 3 variant (85099B): 4-10 units/day out
    v_qty := -(4 + (abs(hashtext(d::text || 'sm3')) % 7));
    INSERT INTO public.stock_movements
      (id, tenant_id, variant_id, warehouse_id, type, quantity, notes, created_at, created_by)
    VALUES (gen_random_uuid(), v_tenant_id, v_v3, v_warehouse_id,
            'sale_out', v_qty, 'SEED-EXPIRY-B3', d::timestamptz, v_cashier_id);

    -- Batch 4 variant (21731): 2-6 units/day out
    v_qty := -(2 + (abs(hashtext(d::text || 'sm4')) % 5));
    INSERT INTO public.stock_movements
      (id, tenant_id, variant_id, warehouse_id, type, quantity, notes, created_at, created_by)
    VALUES (gen_random_uuid(), v_tenant_id, v_v4, v_warehouse_id,
            'sale_out', v_qty, 'SEED-EXPIRY-B4', d::timestamptz, v_cashier_id);

    -- Batch 5 variant (22197): 3-8 units/day out
    v_qty := -(3 + (abs(hashtext(d::text || 'sm5')) % 6));
    INSERT INTO public.stock_movements
      (id, tenant_id, variant_id, warehouse_id, type, quantity, notes, created_at, created_by)
    VALUES (gen_random_uuid(), v_tenant_id, v_v5, v_warehouse_id,
            'sale_out', v_qty, 'SEED-EXPIRY-B5', d::timestamptz, v_cashier_id);

  END LOOP;
  RAISE NOTICE 'Inserted stock_movements (30 days x 5 expiry batches = 150 rows)';

  -- -------------------------------------------------------------------------
  -- 10. Summary
  -- -------------------------------------------------------------------------
  RAISE NOTICE '=== SEED COMPLETE ===';
  RAISE NOTICE 'Tenant: %', v_tenant_id;
  RAISE NOTICE 'Cashier: %', v_cashier_id;
  RAISE NOTICE 'Warehouse: %', v_warehouse_id;
  RAISE NOTICE 'Products with ai_product_code: 8';
  RAISE NOTICE 'Snapshots: 280 rows (35 days x 8 variants)';
  RAISE NOTICE 'Sales: ~360 records (90 days x ~4/day)';
  RAISE NOTICE 'Inventory batches: 5 (with expiry dates)';
  RAISE NOTICE 'Stock movements: 150 rows (30 days x 5 batches)';

END $$;

-- =============================================================================
-- Verification queries — run after the block above completes
-- =============================================================================

-- Products with ai_product_code
SELECT name, sku, ai_product_code
FROM public.products
WHERE ai_product_code IS NOT NULL
ORDER BY ai_product_code;

-- Snapshot count per variant
SELECT p.name, p.ai_product_code, COUNT(*) AS snapshot_days,
       SUM(dps.quantity_sold) AS total_sold
FROM public.daily_product_snapshots dps
JOIN public.product_variants pv ON pv.id = dps.variant_id
JOIN public.products p ON p.id = pv.product_id
WHERE p.ai_product_code IS NOT NULL
GROUP BY p.name, p.ai_product_code
ORDER BY p.ai_product_code;

-- Sales count
SELECT DATE(created_at) AS sale_date, COUNT(*) AS sales_count
FROM public.sales
WHERE invoice_number LIKE 'SEED-%'
GROUP BY DATE(created_at)
ORDER BY sale_date DESC
LIMIT 10;

-- Expiry batches summary
SELECT p.ai_product_code, ib.batch_number, ib.expiry_date,
       ib.expiry_date - CURRENT_DATE AS days_to_expiry,
       ib.quantity_remaining
FROM public.inventory_batches ib
JOIN public.product_variants pv ON pv.id = ib.variant_id
JOIN public.products p ON p.id = pv.product_id
WHERE ib.batch_number LIKE 'SEED-BATCH-%'
ORDER BY ib.expiry_date;
