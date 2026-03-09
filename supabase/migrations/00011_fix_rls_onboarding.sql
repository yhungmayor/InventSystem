-- 00011_fix_rls_onboarding.sql
--
-- Fixes two problems:
--   1. profiles RLS policy recurses into itself → infinite recursion
--   2. Onboarding can't INSERT tenants/roles because no profile exists yet
--
-- Solution:
--   a) Replace profiles policy with id = auth.uid() (no subquery)
--   b) Add a SECURITY DEFINER function for onboarding (bypasses RLS)
--   c) Split INSERT policies on tenants/roles to allow authenticated users

-- ─── 1. Fix profiles infinite recursion ─────────────────────────────────────

DROP POLICY IF EXISTS "tenant_isolation" ON profiles;

-- Users can only read/write their own profile row
CREATE POLICY "profiles_own_row" ON profiles
    FOR ALL
    USING (id = auth.uid())
    WITH CHECK (id = auth.uid());

-- ─── 2. Fix tenants: allow INSERT during onboarding ─────────────────────────

DROP POLICY IF EXISTS "tenant_isolation" ON tenants;

CREATE POLICY "tenants_select" ON tenants
    FOR SELECT USING (id = (SELECT tenant_id FROM profiles WHERE profiles.id = auth.uid()));

CREATE POLICY "tenants_insert" ON tenants
    FOR INSERT WITH CHECK (auth.uid() IS NOT NULL);

CREATE POLICY "tenants_update" ON tenants
    FOR UPDATE
    USING (id = (SELECT tenant_id FROM profiles WHERE profiles.id = auth.uid()))
    WITH CHECK (id = (SELECT tenant_id FROM profiles WHERE profiles.id = auth.uid()));

-- ─── 3. Fix roles: allow INSERT during onboarding ───────────────────────────

DROP POLICY IF EXISTS "tenant_isolation" ON roles;

CREATE POLICY "roles_select" ON roles
    FOR SELECT USING (tenant_id = (SELECT tenant_id FROM profiles WHERE profiles.id = auth.uid()));

CREATE POLICY "roles_insert" ON roles
    FOR INSERT WITH CHECK (auth.uid() IS NOT NULL);

CREATE POLICY "roles_update" ON roles
    FOR UPDATE
    USING (tenant_id = (SELECT tenant_id FROM profiles WHERE profiles.id = auth.uid()))
    WITH CHECK (tenant_id = (SELECT tenant_id FROM profiles WHERE profiles.id = auth.uid()));

CREATE POLICY "roles_delete" ON roles
    FOR DELETE USING (tenant_id = (SELECT tenant_id FROM profiles WHERE profiles.id = auth.uid()));

-- ─── 4. Fix role_permissions: allow INSERT during onboarding ────────────────

DROP POLICY IF EXISTS "tenant_isolation" ON role_permissions;

CREATE POLICY "role_permissions_select" ON role_permissions
    FOR SELECT USING (
        role_id IN (
            SELECT id FROM roles
            WHERE tenant_id = (SELECT tenant_id FROM profiles WHERE profiles.id = auth.uid())
        )
    );

CREATE POLICY "role_permissions_insert" ON role_permissions
    FOR INSERT WITH CHECK (auth.uid() IS NOT NULL);

CREATE POLICY "role_permissions_delete" ON role_permissions
    FOR DELETE USING (
        role_id IN (
            SELECT id FROM roles
            WHERE tenant_id = (SELECT tenant_id FROM profiles WHERE profiles.id = auth.uid())
        )
    );

-- ─── 5. SECURITY DEFINER onboarding function ────────────────────────────────
-- Runs as the DB owner, bypasses RLS entirely.
-- Called by onboardingService instead of individual inserts.

CREATE OR REPLACE FUNCTION create_tenant_with_owner(
    p_business_name TEXT,
    p_slug          TEXT,
    p_currency      TEXT,
    p_user_id       UUID,
    p_full_name     TEXT
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_tenant_id      UUID;
    v_owner_role_id  UUID;
    v_cashier_role_id UUID;
    v_warehouse_id   UUID;
BEGIN
    -- Create tenant
    INSERT INTO tenants (name, slug, currency)
    VALUES (p_business_name, p_slug, p_currency)
    RETURNING id INTO v_tenant_id;

    -- Create Owner role
    INSERT INTO roles (tenant_id, name, description, is_system)
    VALUES (v_tenant_id, 'Owner', 'Full system access', true)
    RETURNING id INTO v_owner_role_id;

    -- Assign all permissions to Owner
    INSERT INTO role_permissions (role_id, permission_id)
    SELECT v_owner_role_id, id FROM permissions;

    -- Create Cashier role
    INSERT INTO roles (tenant_id, name, description, is_system)
    VALUES (v_tenant_id, 'Cashier', 'POS operations only', true)
    RETURNING id INTO v_cashier_role_id;

    -- Assign POS permissions to Cashier
    INSERT INTO role_permissions (role_id, permission_id)
    SELECT v_cashier_role_id, id FROM permissions
    WHERE code IN ('pos.create_sale', 'products.view', 'inventory.view');

    -- Create profile for the owner
    INSERT INTO profiles (id, tenant_id, full_name, role_id)
    VALUES (p_user_id, v_tenant_id, p_full_name, v_owner_role_id);

    -- Create default warehouse
    INSERT INTO warehouses (tenant_id, name, is_default)
    VALUES (v_tenant_id, 'Main Store', true)
    RETURNING id INTO v_warehouse_id;

    RETURN jsonb_build_object(
        'tenant_id',  v_tenant_id,
        'profile_id', p_user_id,
        'warehouse_id', v_warehouse_id
    );
END;
$$;
