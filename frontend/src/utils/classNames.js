/**
 * Concatenate class names, filtering out falsy values.
 * Usage: cn('base', isActive && 'active', variant)
 * @param {...(string|boolean|null|undefined)} classes
 * @returns {string}
 */
export function cn(...classes) {
  return classes.filter(Boolean).join(' ');
}
