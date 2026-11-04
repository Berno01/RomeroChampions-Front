// Modelos para la creación de un nuevo modelo

export interface ColorDraftDTO {
  idColor: number;
  nombreColor: string;
  codigoHex: string;
  codigo: string; // Código del modelo-color
  precio: number | null; // Precio propio del color (null = usa el precio base del modelo)
  costoActual: number | null; // Costo propio del color (null = usa el costo base del modelo)
  photos: Array<{
    file: File | null;
    url: string;
  }>;
  activePhotoIndex: number;
  isSelected: boolean;
}

export interface CreateModeloPayloadDTO {
  nombreModelo: string;
  precio: number;
  costoActual?: number;
  idMarca: number;
  idCategoria: number;
  idEstilo: number;
  idGenero: number;
  colores: Array<{
    idColor: number;
    fotoUrl: string;
    fotos?: string[];
    codigo: string; // Código del modelo-color
    precio?: number | null; // null = hereda del modelo
    costoActual?: number | null; // null = hereda del modelo
  }>;
  idsTallas: number[];
}

export interface FormDraftState {
  nombreModelo: string;
  precio: number;
  costoActual: number;
  idMarca: number | null;
  idCategoria: number | null;
  idEstilo: number | null;
  idGenero: number | null;
  idsTallasSelected: number[];
  coloresDraft: ColorDraftDTO[];
  activeColorIdForUpload: number | null;
}
