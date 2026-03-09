-- 00008_reporting_audit.sql

CREATE TABLE daily_snapshots (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    warehouse_id UUID NOT NULL REFERENCES warehouses(id) ON DELETE CASCADE,
    snapshot_date DATE NOT NULL,
    total_sales_count INT NOT NULL DEFAULT 0,
    total_revenue NUMERIC(14,2) NOT NULL DEFAULT 0,
    total_cost NUMERIC(14,2) NOT NULL DEFAULT 0,
    total_profit NUMERIC(14,2) NOT NULL DEFAULT 0,
    total_units_sold INT NOT NULL DEFAULT 0,
    total_returns_count INT NOT NULL DEFAULT 0,
    total_refund_amount NUMERIC(14,2) NOT NULL DEFAULT 0,
    total_purchase_orders INT NOT NULL DEFAULT 0,
    total_purchase_cost NUMERIC(14,2) NOT NULL DEFAULT 0,
    new_customers_count INT NOT NULL DEFAULT 0,
    active_products_count INT NOT NULL DEFAULT 0,
    low_stock_count INT NOT NULL DEFAULT 0,
    expired_batches_count INT NOT NULL DEFAULT 0,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE(tenant_id, warehouse_id, snapshot_date)
);

CREATE TABLE daily_product_snapshots (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    variant_id UUID NOT NULL REFERENCES product_variants(id) ON DELETE CASCADE,
    warehouse_id UUID NOT NULL REFERENCES warehouses(id) ON DELETE CASCADE,
    snapshot_date DATE NOT NULL,
    quantity_sold INT NOT NULL DEFAULT 0,
    revenue NUMERIC(12,2) NOT NULL DEFAULT 0,
    cost NUMERIC(12,2) NOT NULL DEFAULT 0,
    stock_level INT NOT NULL DEFAULT 0,
    UNIQUE(tenant_id, variant_id, warehouse_id, snapshot_date)
);

CREATE TABLE audit_log (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    profile_id UUID NOT NULL REFERENCES profiles(id),
    action TEXT NOT NULL,
    entity_type TEXT NOT NULL,
    entity_id UUID,
    old_values JSONB,
    new_values JSONB,
    ip_address TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Indexes
CREATE INDEX idx_daily_snapshots_tenant_date ON daily_snapshots(tenant_id, snapshot_date);
CREATE INDEX idx_daily_product_snapshots_lookup ON daily_product_snapshots(tenant_id, variant_id, snapshot_date);
CREATE INDEX idx_audit_log_tenant ON audit_log(tenant_id);
CREATE INDEX idx_audit_log_entity ON audit_log(entity_type, entity_id);
CREATE INDEX idx_audit_log_created ON audit_log(created_at);

-- RLS
ALTER TABLE daily_snapshots ENABLE ROW LEVEL SECURITY;
ALTER TABLE daily_product_snapshots ENABLE ROW LEVEL SECURITY;
ALTER TABLE audit_log ENABLE ROW LEVEL SECURITY;

CREATE POLICY "tenant_isolation" ON daily_snapshots
    FOR ALL USING (tenant_id = (SELECT tenant_id FROM profiles WHERE id = auth.uid()))
    WITH CHECK (tenant_id = (SELECT tenant_id FROM profiles WHERE id = auth.uid()));

CREATE POLICY "tenant_isolation" ON daily_product_snapshots
    FOR ALL USING (tenant_id = (SELECT tenant_id FROM profiles WHERE id = auth.uid()))
    WITH CHECK (tenant_id = (SELECT tenant_id FROM profiles WHERE id = auth.uid()));

CREATE POLICY "tenant_isolation" ON audit_log
    FOR ALL USING (tenant_id = (SELECT tenant_id FROM profiles WHERE id = auth.uid()))
    WITH CHECK (tenant_id = (SELECT tenant_id FROM profiles WHERE id = auth.uid()));
