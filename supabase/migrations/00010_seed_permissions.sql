-- 00010_seed_permissions.sql
-- Global permissions catalog — these are the same for all tenants

INSERT INTO permissions (code, description, module) VALUES
-- Products
('products.view', 'View products', 'products'),
('products.create', 'Create products', 'products'),
('products.update', 'Update products', 'products'),
('products.delete', 'Delete products', 'products'),
-- Inventory
('inventory.view', 'View inventory levels', 'inventory'),
('inventory.adjust', 'Make stock adjustments', 'inventory'),
('inventory.transfer', 'Transfer stock between warehouses', 'inventory'),
-- POS
('pos.create_sale', 'Create sales transactions', 'pos'),
('pos.void_sale', 'Void sales transactions', 'pos'),
('pos.process_return', 'Process returns', 'pos'),
('pos.apply_discount', 'Apply discounts', 'pos'),
-- Documents
('documents.view', 'View invoices and documents', 'documents'),
('documents.create_po', 'Create purchase orders', 'documents'),
('documents.create_quotation', 'Create quotations', 'documents'),
('documents.create_credit_note', 'Issue credit notes', 'documents'),
-- Reports
('reports.view', 'View reports and dashboard', 'reports'),
('reports.export', 'Export data (CSV/Excel)', 'reports'),
-- AI
('ai.forecast', 'Run sales forecasts', 'ai'),
('ai.risk', 'Run risk detection', 'ai'),
('ai.recommendations', 'View product recommendations', 'ai'),
('ai.expiry', 'View expiry predictions', 'ai'),
-- Admin
('admin.manage_users', 'Manage users and roles', 'admin'),
('admin.manage_warehouses', 'Manage warehouses', 'admin'),
('admin.manage_settings', 'Manage tenant settings', 'admin'),
('admin.view_audit_log', 'View audit log', 'admin');
