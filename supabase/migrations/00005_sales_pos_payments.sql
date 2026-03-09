-- 00005_sales_pos_payments.sql

CREATE TABLE sales (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    warehouse_id UUID NOT NULL REFERENCES warehouses(id),
    customer_id UUID REFERENCES customers(id) ON DELETE SET NULL,
    profile_id UUID NOT NULL REFERENCES profiles(id),
    invoice_number TEXT NOT NULL,
    subtotal NUMERIC(12,2) NOT NULL,
    tax_amount NUMERIC(12,2) NOT NULL DEFAULT 0,
    discount_amount NUMERIC(12,2) NOT NULL DEFAULT 0,
    total NUMERIC(12,2) NOT NULL,
    status TEXT NOT NULL DEFAULT 'completed' CHECK (status IN ('completed', 'refunded', 'partially_refunded', 'voided')),
    notes TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE(tenant_id, invoice_number)
);

CREATE TABLE sale_items (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    sale_id UUID NOT NULL REFERENCES sales(id) ON DELETE CASCADE,
    variant_id UUID NOT NULL REFERENCES product_variants(id),
    batch_id UUID REFERENCES inventory_batches(id) ON DELETE SET NULL,
    quantity INT NOT NULL,
    unit_price NUMERIC(12,2) NOT NULL,
    cost_price NUMERIC(12,2),
    discount NUMERIC(12,2) NOT NULL DEFAULT 0,
    line_total NUMERIC(12,2) NOT NULL
);

CREATE TABLE sale_payments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    sale_id UUID NOT NULL REFERENCES sales(id) ON DELETE CASCADE,
    method TEXT NOT NULL CHECK (method IN ('cash', 'card', 'mobile_wallet', 'store_credit')),
    amount NUMERIC(12,2) NOT NULL,
    reference TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE returns (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    sale_id UUID NOT NULL REFERENCES sales(id),
    profile_id UUID NOT NULL REFERENCES profiles(id),
    reason TEXT,
    total_refund NUMERIC(12,2) NOT NULL,
    refund_method TEXT NOT NULL CHECK (refund_method IN ('cash', 'card', 'store_credit')),
    status TEXT NOT NULL DEFAULT 'completed' CHECK (status IN ('completed', 'pending')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE return_items (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    return_id UUID NOT NULL REFERENCES returns(id) ON DELETE CASCADE,
    sale_item_id UUID NOT NULL REFERENCES sale_items(id),
    variant_id UUID NOT NULL REFERENCES product_variants(id),
    quantity INT NOT NULL,
    refund_amount NUMERIC(12,2) NOT NULL
);

-- Indexes
CREATE INDEX idx_sales_tenant ON sales(tenant_id);
CREATE INDEX idx_sales_customer ON sales(customer_id);
CREATE INDEX idx_sales_created ON sales(created_at);
CREATE INDEX idx_sales_warehouse ON sales(warehouse_id);
CREATE INDEX idx_sale_items_sale ON sale_items(sale_id);
CREATE INDEX idx_sale_items_variant ON sale_items(variant_id);
CREATE INDEX idx_returns_tenant ON returns(tenant_id);
CREATE INDEX idx_returns_sale ON returns(sale_id);

-- RLS
ALTER TABLE sales ENABLE ROW LEVEL SECURITY;
ALTER TABLE sale_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE sale_payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE returns ENABLE ROW LEVEL SECURITY;
ALTER TABLE return_items ENABLE ROW LEVEL SECURITY;

CREATE POLICY "tenant_isolation" ON sales
    FOR ALL USING (tenant_id = (SELECT tenant_id FROM profiles WHERE id = auth.uid()))
    WITH CHECK (tenant_id = (SELECT tenant_id FROM profiles WHERE id = auth.uid()));

CREATE POLICY "tenant_isolation" ON sale_items
    FOR ALL USING (sale_id IN (SELECT id FROM sales WHERE tenant_id = (SELECT tenant_id FROM profiles WHERE id = auth.uid())))
    WITH CHECK (sale_id IN (SELECT id FROM sales WHERE tenant_id = (SELECT tenant_id FROM profiles WHERE id = auth.uid())));

CREATE POLICY "tenant_isolation" ON sale_payments
    FOR ALL USING (sale_id IN (SELECT id FROM sales WHERE tenant_id = (SELECT tenant_id FROM profiles WHERE id = auth.uid())))
    WITH CHECK (sale_id IN (SELECT id FROM sales WHERE tenant_id = (SELECT tenant_id FROM profiles WHERE id = auth.uid())));

CREATE POLICY "tenant_isolation" ON returns
    FOR ALL USING (tenant_id = (SELECT tenant_id FROM profiles WHERE id = auth.uid()))
    WITH CHECK (tenant_id = (SELECT tenant_id FROM profiles WHERE id = auth.uid()));

CREATE POLICY "tenant_isolation" ON return_items
    FOR ALL USING (return_id IN (SELECT id FROM returns WHERE tenant_id = (SELECT tenant_id FROM profiles WHERE id = auth.uid())))
    WITH CHECK (return_id IN (SELECT id FROM returns WHERE tenant_id = (SELECT tenant_id FROM profiles WHERE id = auth.uid())));
