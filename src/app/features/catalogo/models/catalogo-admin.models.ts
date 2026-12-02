// Modelos para el módulo de Catálogo Administrativo

export interface MarcaDTO {
  id: number;
  nombre: string;
}

export interface CategoriaDTO {
  id: number;
  nombre: string;
}

export interface EstiloDTO {
  id: number;
  nombre: string;
}

export interface GeneroDTO {
  id: number;
  nombre: string;
}

export interface TallaDTO {
  id: number;
  nombre: string;
}

/** Qué pasaría al quitar una talla de un modelo */
export interface TallaImpactoDTO {
  idTalla: number;
  nombreTalla: string;
  variantes: number;
  stock: number;
  recepciones: number;
  ventas: number;
  eliminable: boolean;
  motivo?: string;
}

export interface ColorDTO {
  id: number;
  nombre: string;
  codigoHex: string; // Cambiado de codigo_hex a codigoHex para coincidir con el backend
}

export interface OpcionesCatalogoDTO {
  marcas: MarcaDTO[];
  categorias: CategoriaDTO[];
  estilos: EstiloDTO[];
  generos?: GeneroDTO[]; // Opcional hasta que el backend lo envíe
  tallas: TallaDTO[];
  colores: ColorDTO[];
}

// Modelos para los Modelos de productos
export interface VarianteDTO {
  id: number;
  talla: TallaDTO;
}

export interface ColorModeloDTO {
  id: number;
  fotoUrl?: string;
  fotos?: string[];
  color: ColorDTO;
  codigo?: string; // Código del modelo-color (ahora viene de modelo_color)
  precio?: number | null; // Precio propio del color (null = hereda del modelo)
  costoActual?: number | null; // Costo propio del color (null = hereda del modelo)
  precioEfectivo?: number; // Precio que realmente se aplica a este color
  variantes?: VarianteDTO[]; // Opcional: solo viene en detalle, no en listado
}

export interface ModeloDTO {
  id: number;
  nombre: string;
  precio: number;
  costoActual?: number;
  marca: MarcaDTO;
  categoria: CategoriaDTO;
  estilo: EstiloDTO;
  genero?: GeneroDTO;
  colores: ColorModeloDTO[];
}

// Mapeo de snake_case a camelCase
export interface ApiColorModeloDTO {
  id: number;
  foto_url?: string;
  fotoUrl?: string;
  fotos?: string[];
  color: ColorDTO;
  codigo?: string;
  precio?: number | null;
  costoActual?: number | null;
  costo_actual?: number | null;
  precioEfectivo?: number;
  precio_efectivo?: number;
  variantes?: VarianteDTO[]; // Opcional: solo viene en detalle
}

export interface ApiModeloDTO {
  id: number;
  nombre: string;
  precio: number;
  costoActual?: number;
  costo_actual?: number;
  marca: MarcaDTO;
  categoria: CategoriaDTO;
  estilo: EstiloDTO;
  genero?: GeneroDTO;
  colores: ApiColorModeloDTO[];
}
