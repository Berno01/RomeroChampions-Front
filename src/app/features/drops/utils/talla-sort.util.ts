const ORDEN_TALLAS = ['XXS', 'XS', 'S', 'M', 'L', 'XL', 'XXL', 'XXXL'];

/**
 * Ordena por nombre de talla: primero las tallas de letra en su orden lógico,
 * luego el resto en orden natural (numérico: 38, 39, 40, 40.5...).
 */
export function sortByTalla<T>(items: T[], getNombre: (item: T) => string): T[] {
  return [...items].sort((a, b) => compareTallas(getNombre(a), getNombre(b)));
}

export function compareTallas(a: string, b: string): number {
  const ia = ORDEN_TALLAS.indexOf((a ?? '').toUpperCase());
  const ib = ORDEN_TALLAS.indexOf((b ?? '').toUpperCase());
  if (ia !== -1 && ib !== -1) return ia - ib;
  if (ia !== -1) return -1;
  if (ib !== -1) return 1;
  return (a ?? '').localeCompare(b ?? '', undefined, { numeric: true });
}
