-- 00014_update_tenant_rpc_new_roles.sql
-- Add Manager and Warehouse Staff system roles to the onboarding RPC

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
    v_tenant_id           UUID;
    v_owner_role_id       UUID;
    v_cashier_role_id     UUID;
    v_manager_role_id     UUID;
    v_warehouse_role_id   UUID;
    v_warehouse_id        UUID;
BEGIN
    -- Create tenant
    INSERT INTO tenants (name, slug, currency)
    VALUES (p_business_name, p_slug, p_currency)
    RETURNING id INTO v_tenant_id;

    -- Owner: all permissions
    INSERT INTO roles (tenant_id, name, description, is_system)
    VALUES (v_tenant_id, 'Owner', 'Full system access', true)
    RETURNING id INTO v_owner_role_id;

    INSERT INTO role_permissions (role_id, permission_id)
    SELECT v_owner_role_id, id FROM permissions;

    -- Cashier: POS + basic view
    INSERT INTO roles (tenant_id, name, description, is_system)
    VALUES (v_tenant_id, 'Cashier', 'POS operations only', true)
    RETURNING id INTO v_cashier_role_id;

    INSERT INTO role_permissions (role_id, permission_id)
    SELECT v_cashier_role_id, id FROM permissions
    WHERE code IN ('pos.create_sale', 'pos.process_return', 'pos.apply_discount',
                   'products.view', 'inventory.view',
                   'customers.view', 'customers.create');

    -- Manager: everything except admin
    INSERT INTO roles (tenant_id, name, description, is_system)
    VALUES (v_tenant_id, 'Manager', 'Full operations access, no admin', true)
    RETURNING id INTO v_manager_role_id;

    INSERT INTO role_permissions (role_id, permission_id)
    SELECT v_manager_role_id, id FROM permissions
    WHERE module != 'admin';

    -- Warehouse Staff: inventory operations only
    INSERT INTO roles (tenant_id, name, description, is_system)
    VALUES (v_tenant_id, 'Warehouse Staff', 'Inventory and stock management', true)
    RETURNING id INTO v_warehouse_role_id;

    INSERT INTO role_permissions (role_id, permission_id)
    SELECT v_warehouse_role_id, id FROM permissions
    WHERE code IN ('inventory.view', 'inventory.adjust', 'inventory.transfer',
                   'products.view',
                   'documents.view', 'documents.create_po');

    -- Profile for the owner
    INSERT INTO profiles (id, tenant_id, full_name, role_id)
    VALUES (p_user_id, v_tenant_id, p_full_name, v_owner_role_id);

    -- Default warehouse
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
