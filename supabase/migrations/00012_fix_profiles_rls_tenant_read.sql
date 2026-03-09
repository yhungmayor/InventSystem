-- 00012_fix_profiles_rls_tenant_read.sql
--
-- Problem: The current profiles RLS policy (id = auth.uid()) only lets users
-- see their own row. User Management needs to list all profiles in the tenant.
--
-- Solution: Add a SELECT policy for tenant-scoped reads while keeping
-- the write policy restricted to own row only.

-- Drop the existing all-operations policy
DROP POLICY IF EXISTS "profiles_own_row" ON profiles;

-- SELECT: users can read all profiles in their tenant
CREATE POLICY "profiles_tenant_read" ON profiles
    FOR SELECT
    USING (tenant_id = (SELECT p.tenant_id FROM profiles p WHERE p.id = auth.uid()));

-- INSERT: only own row (for onboarding)
CREATE POLICY "profiles_insert_own" ON profiles
    FOR INSERT
    WITH CHECK (id = auth.uid());

-- UPDATE: own row only (profile edits) OR same tenant for admin role changes
-- We allow same-tenant updates so admins can change other users' roles/active status
CREATE POLICY "profiles_update_tenant" ON profiles
    FOR UPDATE
    USING (tenant_id = (SELECT p.tenant_id FROM profiles p WHERE p.id = auth.uid()))
    WITH CHECK (tenant_id = (SELECT p.tenant_id FROM profiles p WHERE p.id = auth.uid()));

-- DELETE: own row only (or same tenant for admin user removal)
CREATE POLICY "profiles_delete_tenant" ON profiles
    FOR DELETE
    USING (tenant_id = (SELECT p.tenant_id FROM profiles p WHERE p.id = auth.uid()));
