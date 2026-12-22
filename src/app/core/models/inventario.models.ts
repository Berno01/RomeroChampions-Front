// Modelos para el módulo de Inventario

/**
 * Detalle de una variante específica (Color + Talla)
 */
export interface DetalleVariante {
  id_variante: number;
  stock: number;
  codigo_hex_color: string;
  codigo?: string; // Código del modelo-color (ahora viene de modelo_color)
  precio_base?: number | null; // Precio del color o, si no tiene, del modelo
  costo?: number | null;
  precio_oferta?: number | null; // null = sin oferta
  stock_global?: number; // Stock sumando todas las sucursales (la oferta es global)
}

/**
 * Matriz de inventario por Color y Talla
 * Es un objeto dinámico donde:
 * - Primera clave: Nombre del Color
 * - Segunda clave: Nombre de la Talla
 * - Valor: DetalleVariante (o undefined si no existe esa combinación)
 */
export interface MatrizColorTalla {
  [color: string]: {
    [talla: string]: DetalleVariante | undefined;
  };
}

/**
 * Inventario de una sucursal específica
 */
export interface SucursalInventario {
  id_sucursal: number; // 0 = Global
  nombre_sucursal: string;
  matriz_color_talla: MatrizColorTalla;
}

/**
 * Item de resumen del inventario (lista)
 */
export interface InventarioItem {
  id_modelo: number;
  nombre_modelo: string;
  foto_portada: string;
  categoria: string;
  marca: string;
  estilo: string;
  total_stock_global: number;
  codigos: string[]; // Código de cada color del modelo (para buscar por código)
}

/**
 * Detalle completo del inventario de un modelo
 * Incluye matriz por sucursales
 */
export interface InventarioDetalle {
  id_modelo: number;
  colores_disponibles: string[];
  tallas_disponibles: string[];
  sucursales: SucursalInventario[];
}

/**
 * Helper: Obtener detalle de variante de forma segura
 * Retorna stock 0 si no existe la combinación
 */
export function getDetalleVariante(
  matriz: MatrizColorTalla,
  color: string,
  talla: string,
): DetalleVariante {
  const defaultVariante: DetalleVariante = {
    id_variante: 0,
    stock: 0,
    codigo_hex_color: '#000000',
    codigo: undefined,
  };

  if (!matriz || !matriz[color] || !matriz[color][talla]) {
    return defaultVariante;
  }

  return matriz[color][talla] || defaultVariante;
}

/**
 * Helper: Obtener stock de forma segura
 */
export function getStock(matriz: MatrizColorTalla, color: string, talla: string): number {
  return getDetalleVariante(matriz, color, talla).stock;
}

/**
 * Oferta vigente: positiva, menor al precio base y con stock global.
 * Misma regla que el back, el POS y el catálogo público.
 */
export function ofertaVigente(v: DetalleVariante | undefined | null): boolean {
  if (!v || v.precio_oferta == null || v.precio_base == null) return false;
  return v.precio_oferta > 0 && v.precio_oferta < v.precio_base && (v.stock_global ?? 0) > 0;
}

export function porcentajeOferta(precioBase: number, precioOferta: number): number {
  if (!precioBase) return 0;
  return Math.round((1 - precioOferta / precioBase) * 100);
}

// ==================== Ofertas ====================

export type TipoOferta = 'PORCENTAJE' | 'PRECIO';

export interface OfertaActiva {
  id_variante: number;
  id_modelo: number;
  nombre_modelo: string;
  nombre_color: string;
  codigo_hex_color: string | null;
  codigo_modelo_color: string | null;
  nombre_talla: string;
  foto_url: string | null;
  precio_base: number;
  precio_oferta: number;
  porcentaje: number;
  costo: number | null;
  stock_global: number;
  vigente: boolean;
}

export interface ResultadoOferta {
  aplicadas: number;
  omitidas: { id_variante: number; motivo: string }[];
}
