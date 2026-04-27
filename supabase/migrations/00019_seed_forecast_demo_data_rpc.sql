-- 00019_seed_forecast_demo_data_rpc.sql
--
-- One-shot demo seeder RPC. Inserts a sample product mapped to a real AI
-- catalog code (85123A) plus 30 days of synthetic snapshots and 15 sales for
-- the calling tenant. Lets a brand-new user demo all three AI modules
-- (Forecast, Risk, Recommendations) end-to-end without manual data entry.
--
-- Idempotent: re-clicks refresh the snapshot window to "today" and skip the
-- sales insert if demo invoices already exist.
--
-- SECURITY DEFINER: needed because sale_items RLS denies direct inserts via
-- a CTE in invoker context. Tenant isolation is enforced by deriving v_tenant_id
-- from auth.uid() before any insert; every INSERT scopes to that tenant.

CREATE OR REPLACE FUNCTION seed_forecast_demo_data()
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_user_id     UUID := auth.uid();
    v_tenant_id   UUID;
    v_warehouse_id UUID;
    v_product_id  UUID;
    v_variant_id  UUID;
    v_invoice_no  TEXT;
    v_subtotal    NUMERIC;
    v_qty         INT;
    v_day_offset  INT;
    v_snapshot_date DATE;
    v_existing_sales INT;
BEGIN
    IF v_user_id IS NULL THEN
        RETURN jsonb_build_object('success', false, 'error', 'Not authenticated');
    END IF;

    SELECT tenant_id INTO v_tenant_id FROM profiles WHERE id = v_user_id;
    IF v_tenant_id IS NULL THEN
        RETURN jsonb_build_object('success', false, 'error', 'No tenant for user');
    END IF;

    SELECT id INTO v_warehouse_id
      FROM warehouses
     WHERE tenant_id = v_tenant_id AND is_active
     ORDER BY is_default DESC, created_at ASC
     LIMIT 1;
    IF v_warehouse_id IS NULL THEN
        RETURN jsonb_build_object('success', false, 'error', 'No warehouse configured. Add a warehouse first.');
    END IF;

    -- Product (idempotent on sku per tenant)
    SELECT id INTO v_product_id FROM products
     WHERE tenant_id = v_tenant_id AND sku = 'DEMO-85123A';
    IF v_product_id IS NULL THEN
        INSERT INTO products (tenant_id, name, sku, description, ai_product_code, is_active)
        VALUES (v_tenant_id,
                'Demo: White Hanging Heart T-Light Holder',
                'DEMO-85123A',
                'Sample product for AI module demonstration. Mapped to a real catalog code so all three AI modules return real results.',
                '85123A',
                true)
        RETURNING id INTO v_product_id;
    END IF;

    -- Variant (idempotent on sku per tenant)
    SELECT id INTO v_variant_id FROM product_variants
     WHERE tenant_id = v_tenant_id AND sku = 'DEMO-85123A-1';
    IF v_variant_id IS NULL THEN
        INSERT INTO product_variants (tenant_id, product_id, sku, price, cost_price, is_active)
        VALUES (v_tenant_id, v_product_id, 'DEMO-85123A-1', 12.99, 6.50, true)
        RETURNING id INTO v_variant_id;
    END IF;

    -- 30 days of snapshots ending yesterday. Sine wave around 35 units/day.
    -- Refreshes on each call so the demo always reflects "the last 30 days".
    FOR v_day_offset IN 1..30 LOOP
        v_snapshot_date := (CURRENT_DATE - v_day_offset);
        v_qty := GREATEST(0,
            35 + ROUND(10 * sin(v_day_offset::float / 4.0))::INT
               + ((v_day_offset * 7) % 5) - 2
        );
        INSERT INTO daily_product_snapshots
            (tenant_id, variant_id, warehouse_id, snapshot_date, quantity_sold, revenue, cost, stock_level)
        VALUES
            (v_tenant_id, v_variant_id, v_warehouse_id, v_snapshot_date,
             v_qty, v_qty * 12.99, v_qty * 6.50, 500 - (v_day_offset * v_qty / 30))
        ON CONFLICT (tenant_id, variant_id, warehouse_id, snapshot_date)
        DO UPDATE SET quantity_sold = EXCLUDED.quantity_sold,
                      revenue       = EXCLUDED.revenue,
                      cost          = EXCLUDED.cost,
                      stock_level   = EXCLUDED.stock_level;
    END LOOP;

    -- 15 sales over the last 30 days (one every other day) -- only if not yet seeded.
    SELECT COUNT(*) INTO v_existing_sales
      FROM sales
     WHERE tenant_id = v_tenant_id AND invoice_number LIKE 'DEMO-INV-%';
    IF v_existing_sales = 0 THEN
        FOR v_day_offset IN 1..15 LOOP
            v_qty := 30 + ((v_day_offset * 13) % 10);
            v_subtotal := v_qty * 12.99;
            v_invoice_no := 'DEMO-INV-' || LPAD(v_day_offset::TEXT, 4, '0');
            WITH new_sale AS (
                INSERT INTO sales (tenant_id, warehouse_id, profile_id, invoice_number,
                                   subtotal, tax_amount, discount_amount, total, status, created_at)
                VALUES (v_tenant_id, v_warehouse_id, v_user_id, v_invoice_no,
                        v_subtotal, 0, 0, v_subtotal, 'completed',
                        (CURRENT_DATE - (v_day_offset * 2))::TIMESTAMPTZ + interval '12 hours')
                RETURNING id
            )
            INSERT INTO sale_items (sale_id, variant_id, quantity, unit_price, cost_price, discount, line_total)
            SELECT id, v_variant_id, v_qty, 12.99, 6.50, 0, v_subtotal FROM new_sale;
        END LOOP;
    END IF;

    RETURN jsonb_build_object(
        'success', true,
        'product_id', v_product_id,
        'variant_id', v_variant_id,
        'warehouse_id', v_warehouse_id,
        'product_name', 'Demo: White Hanging Heart T-Light Holder',
        'snapshots_seeded', 30,
        'sales_seeded', CASE WHEN v_existing_sales = 0 THEN 15 ELSE 0 END
    );
END;
$$;

GRANT EXECUTE ON FUNCTION seed_forecast_demo_data() TO authenticated;
