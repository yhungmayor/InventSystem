-- 00016_profile_warehouses.sql
-- Per-user warehouse access control

CREATE TABLE IF NOT EXISTS profile_warehouses (
    profile_id   UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
    warehouse_id UUID NOT NULL REFERENCES warehouses(id) ON DELETE CASCADE,
    tenant_id    UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    created_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
    PRIMARY KEY (profile_id, warehouse_id)
);

CREATE INDEX IF NOT EXISTS idx_profile_warehouses_profile   ON profile_warehouses(profile_id);
CREATE INDEX IF NOT EXISTS idx_profile_warehouses_warehouse ON profile_warehouses(warehouse_id);
CREATE INDEX IF NOT EXISTS idx_profile_warehouses_tenant    ON profile_warehouses(tenant_id);

ALTER TABLE profile_warehouses ENABLE ROW LEVEL SECURITY;

CREATE POLICY "tenant_isolation" ON profile_warehouses
    FOR ALL
    USING  (tenant_id = (SELECT tenant_id FROM profiles WHERE id = auth.uid()))
    WITH CHECK (tenant_id = (SELECT tenant_id FROM profiles WHERE id = auth.uid()));

CREATE OR REPLACE FUNCTION get_accessible_warehouses(p_user_id UUID)
RETURNS TABLE (warehouse_id UUID)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
    SELECT w.id
    FROM warehouses w
    WHERE w.tenant_id = (SELECT tenant_id FROM profiles WHERE id = p_user_id)
      AND w.is_active = true
      AND (
          NOT EXISTS (
              SELECT 1 FROM profile_warehouses pw WHERE pw.profile_id = p_user_id
          )
          OR
          EXISTS (
              SELECT 1 FROM profile_warehouses pw
              WHERE pw.profile_id = p_user_id AND pw.warehouse_id = w.id
          )
      );
$$;
