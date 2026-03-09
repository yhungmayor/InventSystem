-- 00007_ai_integration.sql

CREATE TABLE ai_forecast_cache (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    variant_id UUID NOT NULL REFERENCES product_variants(id) ON DELETE CASCADE,
    horizon_days INT NOT NULL CHECK (horizon_days IN (7, 30, 90)),
    input_params JSONB NOT NULL,
    predictions JSONB NOT NULL,
    total_units NUMERIC(10,2) NOT NULL,
    daily_average NUMERIC(10,2) NOT NULL,
    peak_day INT NOT NULL,
    peak_value NUMERIC(10,2) NOT NULL,
    summary TEXT NOT NULL,
    requested_by UUID NOT NULL REFERENCES profiles(id),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE ai_risk_cache (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    variant_id UUID NOT NULL REFERENCES product_variants(id) ON DELETE CASCADE,
    ai_product_code TEXT,
    risk_label TEXT NOT NULL,
    risk_level INT NOT NULL CHECK (risk_level IN (0, 1, 2)),
    confidence_pct NUMERIC(5,2) NOT NULL,
    confidence_low NUMERIC(5,2) NOT NULL,
    confidence_medium NUMERIC(5,2) NOT NULL,
    confidence_high NUMERIC(5,2) NOT NULL,
    explanation TEXT NOT NULL,
    input_params JSONB,
    requested_by UUID NOT NULL REFERENCES profiles(id),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE ai_recommendation_cache (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    variant_id UUID NOT NULL REFERENCES product_variants(id) ON DELETE CASCADE,
    ai_product_code TEXT NOT NULL,
    cf_results JSONB NOT NULL,
    cf_total INT NOT NULL,
    rules_results JSONB NOT NULL,
    rules_total INT NOT NULL,
    requested_by UUID NOT NULL REFERENCES profiles(id),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE ai_expiry_predictions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    batch_id UUID NOT NULL REFERENCES inventory_batches(id) ON DELETE CASCADE,
    variant_id UUID NOT NULL REFERENCES product_variants(id) ON DELETE CASCADE,
    days_until_expiry INT NOT NULL,
    sales_velocity NUMERIC(10,2) NOT NULL,
    predicted_units_remaining NUMERIC(10,2) NOT NULL,
    urgency_level TEXT NOT NULL CHECK (urgency_level IN ('immediate', 'short_term', 'long_term')),
    recommendation TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Indexes
CREATE INDEX idx_ai_forecast_tenant_variant ON ai_forecast_cache(tenant_id, variant_id);
CREATE INDEX idx_ai_forecast_created ON ai_forecast_cache(created_at);
CREATE INDEX idx_ai_risk_tenant_variant ON ai_risk_cache(tenant_id, variant_id);
CREATE INDEX idx_ai_risk_created ON ai_risk_cache(created_at);
CREATE INDEX idx_ai_recommendation_tenant ON ai_recommendation_cache(tenant_id, variant_id);
CREATE INDEX idx_ai_expiry_tenant ON ai_expiry_predictions(tenant_id);
CREATE INDEX idx_ai_expiry_batch ON ai_expiry_predictions(batch_id);
CREATE INDEX idx_ai_expiry_urgency ON ai_expiry_predictions(tenant_id, urgency_level);

-- RLS
ALTER TABLE ai_forecast_cache ENABLE ROW LEVEL SECURITY;
ALTER TABLE ai_risk_cache ENABLE ROW LEVEL SECURITY;
ALTER TABLE ai_recommendation_cache ENABLE ROW LEVEL SECURITY;
ALTER TABLE ai_expiry_predictions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "tenant_isolation" ON ai_forecast_cache
    FOR ALL USING (tenant_id = (SELECT tenant_id FROM profiles WHERE id = auth.uid()))
    WITH CHECK (tenant_id = (SELECT tenant_id FROM profiles WHERE id = auth.uid()));

CREATE POLICY "tenant_isolation" ON ai_risk_cache
    FOR ALL USING (tenant_id = (SELECT tenant_id FROM profiles WHERE id = auth.uid()))
    WITH CHECK (tenant_id = (SELECT tenant_id FROM profiles WHERE id = auth.uid()));

CREATE POLICY "tenant_isolation" ON ai_recommendation_cache
    FOR ALL USING (tenant_id = (SELECT tenant_id FROM profiles WHERE id = auth.uid()))
    WITH CHECK (tenant_id = (SELECT tenant_id FROM profiles WHERE id = auth.uid()));

CREATE POLICY "tenant_isolation" ON ai_expiry_predictions
    FOR ALL USING (tenant_id = (SELECT tenant_id FROM profiles WHERE id = auth.uid()))
    WITH CHECK (tenant_id = (SELECT tenant_id FROM profiles WHERE id = auth.uid()));
