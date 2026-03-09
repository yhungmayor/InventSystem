-- 00001_tenants_auth_permissions.sql
-- Foundation: tenants, permissions, roles, profiles

-- Tenants
CREATE TABLE tenants (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name TEXT NOT NULL,
    slug TEXT NOT NULL UNIQUE,
    logo_url TEXT,
    currency TEXT NOT NULL DEFAULT 'GBP',
    timezone TEXT NOT NULL DEFAULT 'UTC',
    settings JSONB NOT NULL DEFAULT '{}',
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Global permissions catalog (no tenant_id — shared across all tenants)
CREATE TABLE permissions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    code TEXT NOT NULL UNIQUE,
    description TEXT NOT NULL,
    module TEXT NOT NULL
);

-- Tenant-scoped roles
CREATE TABLE roles (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    description TEXT,
    is_system BOOLEAN NOT NULL DEFAULT false,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Role-permission junction
CREATE TABLE role_permissions (
    role_id UUID NOT NULL REFERENCES roles(id) ON DELETE CASCADE,
    permission_id UUID NOT NULL REFERENCES permissions(id) ON DELETE CASCADE,
    PRIMARY KEY (role_id, permission_id)
);

-- User profiles (extends Supabase auth.users)
CREATE TABLE profiles (
    id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    full_name TEXT NOT NULL,
    avatar_url TEXT,
    phone TEXT,
    role_id UUID NOT NULL REFERENCES roles(id),
    is_active BOOLEAN NOT NULL DEFAULT true,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Indexes
CREATE INDEX idx_profiles_tenant ON profiles(tenant_id);
CREATE INDEX idx_roles_tenant ON roles(tenant_id);

-- RLS
ALTER TABLE tenants ENABLE ROW LEVEL SECURITY;
ALTER TABLE roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE role_permissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;

-- Tenants: users see only their own tenant
CREATE POLICY "tenant_isolation" ON tenants
    FOR ALL USING (id = (SELECT tenant_id FROM profiles WHERE id = auth.uid()))
    WITH CHECK (id = (SELECT tenant_id FROM profiles WHERE id = auth.uid()));

-- Roles: users see only their tenant's roles
CREATE POLICY "tenant_isolation" ON roles
    FOR ALL USING (tenant_id = (SELECT tenant_id FROM profiles WHERE id = auth.uid()))
    WITH CHECK (tenant_id = (SELECT tenant_id FROM profiles WHERE id = auth.uid()));

-- Role permissions: users see only permissions for their tenant's roles
CREATE POLICY "tenant_isolation" ON role_permissions
    FOR ALL USING (role_id IN (SELECT id FROM roles WHERE tenant_id = (SELECT tenant_id FROM profiles WHERE id = auth.uid())))
    WITH CHECK (role_id IN (SELECT id FROM roles WHERE tenant_id = (SELECT tenant_id FROM profiles WHERE id = auth.uid())));

-- Profiles: users see only profiles in their tenant
CREATE POLICY "tenant_isolation" ON profiles
    FOR ALL USING (tenant_id = (SELECT tenant_id FROM profiles WHERE id = auth.uid()))
    WITH CHECK (tenant_id = (SELECT tenant_id FROM profiles WHERE id = auth.uid()));

-- Permissions: readable by all authenticated users (global catalog)
ALTER TABLE permissions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "read_all" ON permissions FOR SELECT USING (auth.role() = 'authenticated');
