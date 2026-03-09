-- 00013_expand_permissions_roles.sql
-- Add missing permission codes and new system roles to onboarding RPC

-- 1. Add customer + supplier permission codes to the global catalog
INSERT INTO permissions (code, description, module) VALUES
  ('customers.view',   'View customers',           'customers'),
  ('customers.create', 'Create customers',          'customers'),
  ('customers.update', 'Update customer details',   'customers'),
  ('customers.delete', 'Delete customers',          'customers'),
  ('suppliers.view',   'View suppliers',            'suppliers'),
  ('suppliers.create', 'Create suppliers',          'suppliers'),
  ('suppliers.update', 'Update supplier details',   'suppliers'),
  ('suppliers.delete', 'Delete suppliers',          'suppliers')
ON CONFLICT (code) DO NOTHING;

-- 2. Backfill: assign ALL permissions to every existing Owner role
INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id
FROM roles r
CROSS JOIN permissions p
WHERE r.name = 'Owner'
  AND r.is_system = true
  AND NOT EXISTS (
    SELECT 1 FROM role_permissions rp
    WHERE rp.role_id = r.id AND rp.permission_id = p.id
  );
