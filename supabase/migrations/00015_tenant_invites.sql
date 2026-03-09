-- 00015_tenant_invites.sql
-- Invite system: store pending invites, accepted by users on signup

CREATE TABLE IF NOT EXISTS tenant_invites (
    id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id     UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    role_id       UUID NOT NULL REFERENCES roles(id) ON DELETE CASCADE,
    email         TEXT NOT NULL,
    invited_by    UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
    token         TEXT NOT NULL UNIQUE DEFAULT encode(gen_random_bytes(24), 'hex'),
    expires_at    TIMESTAMPTZ NOT NULL DEFAULT (now() + interval '7 days'),
    accepted_at   TIMESTAMPTZ,
    created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_tenant_invites_token  ON tenant_invites(token);
CREATE INDEX IF NOT EXISTS idx_tenant_invites_email  ON tenant_invites(email);
CREATE INDEX IF NOT EXISTS idx_tenant_invites_tenant ON tenant_invites(tenant_id);

ALTER TABLE tenant_invites ENABLE ROW LEVEL SECURITY;

-- Tenant members can view and create invites for their tenant
CREATE POLICY "tenant_isolation" ON tenant_invites
    FOR ALL
    USING  (tenant_id = (SELECT tenant_id FROM profiles WHERE id = auth.uid()))
    WITH CHECK (tenant_id = (SELECT tenant_id FROM profiles WHERE id = auth.uid()));

-- Public read by token (unauthenticated invite acceptance check)
CREATE POLICY "public_read_by_token" ON tenant_invites
    FOR SELECT
    USING (token IS NOT NULL);

-- SECURITY DEFINER function to accept an invite
CREATE OR REPLACE FUNCTION accept_tenant_invite(
    p_token   TEXT,
    p_user_id UUID,
    p_name    TEXT
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_invite  tenant_invites%ROWTYPE;
BEGIN
    SELECT * INTO v_invite
    FROM tenant_invites
    WHERE token = p_token
      AND accepted_at IS NULL
      AND expires_at > now()
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Invite not found, already used, or expired';
    END IF;

    INSERT INTO profiles (id, tenant_id, full_name, role_id)
    VALUES (p_user_id, v_invite.tenant_id, p_name, v_invite.role_id)
    ON CONFLICT (id) DO NOTHING;

    UPDATE tenant_invites
    SET accepted_at = now()
    WHERE id = v_invite.id;

    RETURN jsonb_build_object(
        'tenant_id', v_invite.tenant_id,
        'role_id',   v_invite.role_id
    );
END;
$$;
