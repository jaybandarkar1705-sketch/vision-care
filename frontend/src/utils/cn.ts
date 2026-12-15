export type ClassValue = string | number | boolean | null | undefined

/**
 * Combines conditional class strings cleanly without empty tokens.
 */
export function cn(...classes: ClassValue[]): string {
  return classes.filter((item): item is string => typeof item === 'string' && item.trim().length > 0).join(' ')
}
