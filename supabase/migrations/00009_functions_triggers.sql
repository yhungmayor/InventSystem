-- 00009_functions_triggers.sql
-- Triggers for: updated_at auto-update, inventory_levels sync, single default warehouse

-- 1. Generic updated_at trigger function
CREATE OR REPLACE FUNCTION update_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = now();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Apply updated_at trigger to all tables with updated_at column
CREATE TRIGGER set_updated_at BEFORE UPDATE ON tenants FOR EACH ROW EXECUTE FUNCTION update_updated_at();
CREATE TRIGGER set_updated_at BEFORE UPDATE ON profiles FOR EACH ROW EXECUTE FUNCTION update_updated_at();
CREATE TRIGGER set_updated_at BEFORE UPDATE ON categories FOR EACH ROW EXECUTE FUNCTION update_updated_at();
CREATE TRIGGER set_updated_at BEFORE UPDATE ON products FOR EACH ROW EXECUTE FUNCTION update_updated_at();
CREATE TRIGGER set_updated_at BEFORE UPDATE ON product_variants FOR EACH ROW EXECUTE FUNCTION update_updated_at();
CREATE TRIGGER set_updated_at BEFORE UPDATE ON customers FOR EACH ROW EXECUTE FUNCTION update_updated_at();
CREATE TRIGGER set_updated_at BEFORE UPDATE ON suppliers FOR EACH ROW EXECUTE FUNCTION update_updated_at();
CREATE TRIGGER set_updated_at BEFORE UPDATE ON warehouses FOR EACH ROW EXECUTE FUNCTION update_updated_at();
CREATE TRIGGER set_updated_at BEFORE UPDATE ON inventory_batches FOR EACH ROW EXECUTE FUNCTION update_updated_at();
CREATE TRIGGER set_updated_at BEFORE UPDATE ON purchase_orders FOR EACH ROW EXECUTE FUNCTION update_updated_at();
CREATE TRIGGER set_updated_at BEFORE UPDATE ON quotations FOR EACH ROW EXECUTE FUNCTION update_updated_at();

-- 2. Inventory levels sync: update total_quantity when batch quantity_remaining changes
CREATE OR REPLACE FUNCTION sync_inventory_levels()
RETURNS TRIGGER AS $$
BEGIN
    -- Upsert inventory_levels for the affected variant+warehouse
    INSERT INTO inventory_levels (tenant_id, variant_id, warehouse_id, total_quantity, last_updated)
    VALUES (
        COALESCE(NEW.tenant_id, OLD.tenant_id),
        COALESCE(NEW.variant_id, OLD.variant_id),
        COALESCE(NEW.warehouse_id, OLD.warehouse_id),
        (SELECT COALESCE(SUM(quantity_remaining), 0)
         FROM inventory_batches
         WHERE variant_id = COALESCE(NEW.variant_id, OLD.variant_id)
           AND warehouse_id = COALESCE(NEW.warehouse_id, OLD.warehouse_id)
           AND tenant_id = COALESCE(NEW.tenant_id, OLD.tenant_id)),
        now()
    )
    ON CONFLICT (tenant_id, variant_id, warehouse_id)
    DO UPDATE SET
        total_quantity = EXCLUDED.total_quantity,
        last_updated = now();

    RETURN COALESCE(NEW, OLD);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE TRIGGER sync_inventory_after_batch_change
    AFTER INSERT OR UPDATE OF quantity_remaining OR DELETE
    ON inventory_batches
    FOR EACH ROW
    EXECUTE FUNCTION sync_inventory_levels();

-- 3. Ensure only one default warehouse per tenant
CREATE OR REPLACE FUNCTION enforce_single_default_warehouse()
RETURNS TRIGGER AS $$
BEGIN
    IF NEW.is_default = true THEN
        UPDATE warehouses
        SET is_default = false
        WHERE tenant_id = NEW.tenant_id
          AND id != NEW.id
          AND is_default = true;
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER enforce_default_warehouse
    BEFORE INSERT OR UPDATE OF is_default
    ON warehouses
    FOR EACH ROW
    WHEN (NEW.is_default = true)
    EXECUTE FUNCTION enforce_single_default_warehouse();
