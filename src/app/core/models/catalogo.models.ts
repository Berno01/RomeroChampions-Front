export interface ResumenPrendaDTO {
  idModelo: number;
  nombreModelo: string;
  nombreMarca: string;
  nombreCategoria: string;
  fotoPortada: string;
  precio: number; // Precio mínimo entre los colores ("desde")
  precioMaximo?: number; // Precio máximo entre los colores
  stockTotal: number;
  pocasUnidades: boolean;
  codigos: string[]; // Códigos del modelo-color
  tallas: string[]; // Tallas disponibles del modelo
  enOferta?: boolean; // Alguna variante con stock tiene oferta vigente
}

export interface TallaDTO {
  idVariante: number;
  nombreTalla: string;
  stock: number;
  precioOferta?: number | null; // Precio de oferta vigente (hasta agotar stock); null = sin oferta
}

export interface ColorDTO {
  nombreColor: string;
  codigoHex: string;
  fotoUrl: string;
  fotos?: string[];
  codigo?: string; // Código del modelo-color (ahora viene de modelo_color)
  precio?: number; // Precio efectivo del color (puede diferir del precio del modelo)
  tallas: TallaDTO[];
}

export interface DetallePrendaDTO {
  idModelo: number;
  nombreModelo: string;
  nombreMarca: string;
  nombreCategoria: string;
  nombreEstilo: string;
  nombreGenero?: string;
  precio: number;
  stockTotalSucursal: number;
  colores: ColorDTO[];
}
