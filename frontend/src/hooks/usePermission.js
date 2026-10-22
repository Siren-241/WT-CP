import { useAuth } from '@auth/useAuth';
import { hasPermission } from '@config/permissions';

/**
 * Check if the current user has permission for an action on a resource.
 * @returns {(action: string, resource: string) => boolean}
 *
 * Usage:
 *   const can = usePermission();
 *   if (can('delete', 'employees')) { ... }
 */
export function usePermission() {
  const { role } = useAuth();
  return (action, resource) => hasPermission(role, action, resource);
}
