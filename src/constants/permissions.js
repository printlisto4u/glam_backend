/**
 * Permission matrix. Routes should check permissions (not raw roles) so a
 * "manager" role can be enabled later by editing only this file.
 */
const ROLES = { ADMIN: 'admin', MANAGER: 'manager', EMPLOYEE: 'employee' };

const ALL = '*';

const PERMISSIONS = {
  [ROLES.ADMIN]: [ALL],
  // Not exposed in the UI yet; ready for a future manager role.
  [ROLES.MANAGER]: [
    'attendance:read:all',
    'attendance:edit',
    'leave:read:all',
    'leave:review',
    'employees:read',
    'enquiries:manage',
    'products:manage',
    'customers:manage',
    'documents:manage',
  ],
  [ROLES.EMPLOYEE]: [
    'attendance:self',
    'leave:self',
    'profile:self',
    'notifications:self',
  ],
};

function hasPermission(role, permission) {
  const list = PERMISSIONS[role] || [];
  return list.includes(ALL) || list.includes(permission);
}

module.exports = { ROLES, PERMISSIONS, hasPermission };
