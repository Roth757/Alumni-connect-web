-- Initialize default roles
INSERT INTO roles (id, name, description, is_system, created_at) VALUES
    ('a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11', 'admin', 'System administrator with full access', true, NOW()),
    ('b0eebc99-9c0b-4ef8-bb6d-6bb9bd380a12', 'moderator', 'Content moderator with limited admin access', true, NOW()),
    ('c0eebc99-9c0b-4ef8-bb6d-6bb9bd380a13', 'alumni', 'Verified alumni member', true, NOW()),
    ('d0eebc99-9c0b-4ef8-bb6d-6bb9bd380a14', 'student', 'Current student', true, NOW())
ON CONFLICT (name) DO NOTHING;

-- Initialize default permissions
INSERT INTO permissions (id, name, description, resource, action) VALUES
    ('e0eebc99-9c0b-4ef8-bb6d-6bb9bd380a15', 'users:read', 'Read user profiles', 'users', 'read'),
    ('e0eebc99-9c0b-4ef8-bb6d-6bb9bd380a16', 'users:write', 'Create/update users', 'users', 'write'),
    ('e0eebc99-9c0b-4ef8-bb6d-6bb9bd380a17', 'users:delete', 'Delete users', 'users', 'delete'),
    ('e0eebc99-9c0b-4ef8-bb6d-6bb9bd380a18', 'events:read', 'Read events', 'events', 'read'),
    ('e0eebc99-9c0b-4ef8-bb6d-6bb9bd380a19', 'events:write', 'Create/update events', 'events', 'write'),
    ('e0eebc99-9c0b-4ef8-bb6d-6bb9bd380a20', 'events:delete', 'Delete events', 'events', 'delete'),
    ('e0eebc99-9c0b-4ef8-bb6d-6bb9bd380a21', 'jobs:read', 'Read job postings', 'jobs', 'read'),
    ('e0eebc99-9c0b-4ef8-bb6d-6bb9bd380a22', 'jobs:write', 'Create/update job postings', 'jobs', 'write'),
    ('e0eebc99-9c0b-4ef8-bb6d-6bb9bd380a23', 'jobs:delete', 'Delete job postings', 'jobs', 'delete'),
    ('e0eebc99-9c0b-4ef8-bb6d-6bb9bd380a24', 'admin:access', 'Access admin panel', 'admin', 'access')
ON CONFLICT (name) DO NOTHING;

-- Assign permissions to admin role
INSERT INTO role_permissions (role_id, permission_id)
SELECT 'a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11', id FROM permissions
ON CONFLICT DO NOTHING;

-- Assign basic permissions to alumni role
INSERT INTO role_permissions (role_id, permission_id)
SELECT 'c0eebc99-9c0b-4ef8-bb6d-6bb9bd380a13', id FROM permissions
WHERE name IN ('users:read', 'events:read', 'jobs:read', 'jobs:write')
ON CONFLICT DO NOTHING;

-- Assign basic permissions to student role
INSERT INTO role_permissions (role_id, permission_id)
SELECT 'd0eebc99-9c0b-4ef8-bb6d-6bb9bd380a14', id FROM permissions
WHERE name IN ('users:read', 'events:read', 'jobs:read')
ON CONFLICT DO NOTHING;
