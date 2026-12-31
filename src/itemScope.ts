/** Display-only trim. The stored item_scope stays verbatim. */
export function displayItemScope(scope: string): string {
  return scope.replace(/^(solo|sólo)\s+/i, '');
}
