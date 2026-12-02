import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { map } from 'rxjs/operators';
import { environment } from '../../../../environments/environment';
import {
  OpcionesCatalogoDTO,
  ModeloDTO,
  ApiModeloDTO,
  MarcaDTO,
  CategoriaDTO,
  EstiloDTO,
  GeneroDTO,
  TallaDTO,
  TallaImpactoDTO,
  ColorDTO,
} from '../models/catalogo-admin.models';

@Injectable({
  providedIn: 'root',
})
export class CatalogoAdminService {
  private http = inject(HttpClient);
  private apiUrl = environment.apiUrl;
  private readonly tallaOrdenLetras: Record<string, number> = {
    S: 1,
    M: 2,
    L: 3,
    XL: 4,
    XXL: 5,
  };

  private normalizeFotos(fotos?: Array<string | undefined>, fotoUrl?: string): string[] {
    const merged = fotos && fotos.length > 0 ? fotos : fotoUrl ? [fotoUrl] : [];
    return merged.map((url) => (url ?? '').trim()).filter((url) => url.length > 0);
  }

  private parseNumericTalla(nombre: string): number | null {
    const cleaned = (nombre || '').trim().replace(',', '.');
    if (!cleaned) return null;
    return /^\d+(\.\d+)?$/.test(cleaned) ? Number(cleaned) : null;
  }

  private sortTallas(tallas: TallaDTO[]): TallaDTO[] {
    return [...(tallas || [])].sort((a, b) => {
      const aNombre = (a.nombre || '').trim();
      const bNombre = (b.nombre || '').trim();

      const aNum = this.parseNumericTalla(aNombre);
      const bNum = this.parseNumericTalla(bNombre);

      // 1) Numéricas de menor a mayor
      if (aNum !== null && bNum !== null) return aNum - bNum;
      if (aNum !== null) return -1;
      if (bNum !== null) return 1;

      // 2) Letras con orden de negocio
      const aRank = this.tallaOrdenLetras[aNombre.toUpperCase()] ?? Number.MAX_SAFE_INTEGER;
      const bRank = this.tallaOrdenLetras[bNombre.toUpperCase()] ?? Number.MAX_SAFE_INTEGER;
      if (aRank !== bRank) return aRank - bRank;

      // 3) Fallback alfabético para otros casos
      return aNombre.localeCompare(bNombre, 'es', { sensitivity: 'base' });
    });
  }

  /**
   * GET /api/catalogo/opciones
   * Obtiene todas las opciones para los filtros (marcas, categorías, cortes, etc.)
   */
  getOpciones(): Observable<OpcionesCatalogoDTO> {
    return this.http.get<OpcionesCatalogoDTO>(`${this.apiUrl}/catalogo/opciones`).pipe(
      map((opciones) => ({
        ...opciones,
        tallas: this.sortTallas(opciones.tallas || []),
      })),
    );
  }

  /**
   * GET /api/catalogo/modelo
   * Obtiene la lista completa de modelos con todos sus detalles
   */
  getModelos(): Observable<ModeloDTO[]> {
    return this.http.get<ApiModeloDTO[]>(`${this.apiUrl}/catalogo/modelo`).pipe(
      map((modelos) =>
        modelos.map((modelo) => {
          const marca = modelo.marca ?? { id: 0, nombre: 'SIN MARCA' };
          const categoria = modelo.categoria ?? { id: 0, nombre: 'SIN CATEGORIA' };
          const estilo = modelo.estilo ?? { id: 0, nombre: 'SIN ESTILO' };
          const colores = modelo.colores ?? [];

          return {
            id: modelo.id,
            nombre: modelo.nombre,
            precio: modelo.precio || 0,
            marca,
            categoria,
            estilo,
            genero: modelo.genero,
            colores: colores.map((color) => {
              const fotos = this.normalizeFotos(color.fotos, color.foto_url || color.fotoUrl);
              return {
                id: color.id,
                fotos,
                fotoUrl: fotos[0] || color.foto_url || color.fotoUrl || '',
                color: color.color,
                codigo: color.codigo,
                precio: color.precio ?? null,
                precioEfectivo: color.precio_efectivo ?? color.precioEfectivo ?? color.precio ?? modelo.precio ?? 0,
                variantes: color.variantes,
              };
            }),
          };
        }),
      ),
    );
  }

  /**
   * GET /api/catalogo/modelo/{id}
   * Obtiene un modelo específico por ID
   */
  getModeloById(id: number): Observable<ModeloDTO> {
    return this.http.get<any>(`${this.apiUrl}/catalogo/modelo/${id}`).pipe(
      map((modelo) => ({
        id: modelo.id,
        nombre: modelo.nombre,
        precio: modelo.precio || 0,
        costoActual: modelo.costoActual ?? modelo.costo_actual ?? 0,
        marca: modelo.marca ?? { id: 0, nombre: 'SIN MARCA' },
        categoria: modelo.categoria ?? { id: 0, nombre: 'SIN CATEGORIA' },
        estilo: modelo.estilo ?? { id: 0, nombre: 'SIN ESTILO' },
        genero: modelo.genero,
        colores: (modelo.colores ?? []).map((color: any) => ({
          fotos: this.normalizeFotos(color.fotos, color.foto_url || color.fotoUrl),
          id: color.id,
          fotoUrl:
            this.normalizeFotos(color.fotos, color.foto_url || color.fotoUrl)[0] ||
            color.foto_url ||
            color.fotoUrl ||
            '',
          color: color.color,
          codigo: color.codigo,
          precio: color.precio ?? null,
          costoActual: color.costoActual ?? color.costo_actual ?? null,
          precioEfectivo: color.precio_efectivo ?? color.precioEfectivo ?? color.precio ?? modelo.precio ?? 0,
          variantes: color.variantes,
        })),
      })),
    );
  }

  /**
   * POST /api/catalogo/modelo
   * Crea un nuevo modelo
   */
  createModelo(modelo: any): Observable<ModeloDTO> {
    return this.http.post<ModeloDTO>(`${this.apiUrl}/catalogo/modelo`, modelo);
  }

  /**
   * PUT /api/catalogo/modelo/{id}
   * Actualiza un modelo existente
   */
  updateModelo(id: number, modelo: any): Observable<ModeloDTO> {
    return this.http.put<ModeloDTO>(`${this.apiUrl}/catalogo/modelo/${id}`, {
      ...modelo,
      id_modelo: id,
    });
  }

  /**
   * DELETE /api/catalogo/modelo/{id}
   * Elimina un modelo
   */
  deleteModelo(id: number): Observable<void> {
    return this.http.delete<void>(`${this.apiUrl}/catalogo/modelo/${id}`);
  }

  /**
   * GET /api/catalogo/modelo/{id}/tallas/impacto
   * Qué pasaría al quitar cada talla del modelo (stock, ingresos, ventas)
   */
  getImpactoTallas(idModelo: number): Observable<TallaImpactoDTO[]> {
    return this.http.get<TallaImpactoDTO[]>(
      `${this.apiUrl}/catalogo/modelo/${idModelo}/tallas/impacto`,
    );
  }

  /**
   * DELETE /api/catalogo/modelo/{id}/tallas/{idTalla}
   * Quita la talla de todos los colores (409 si tiene historial)
   */
  eliminarTallaDeModelo(
    idModelo: number,
    idTalla: number,
  ): Observable<{ variantesEliminadas: number }> {
    return this.http.delete<{ variantesEliminadas: number }>(
      `${this.apiUrl}/catalogo/modelo/${idModelo}/tallas/${idTalla}`,
    );
  }

  // ========== MARCAS ==========
  /**
   * POST /api/catalogo/marcas
   * Crea una nueva marca
   */
  createMarca(nombre: string): Observable<MarcaDTO> {
    return this.http.post<MarcaDTO>(`${this.apiUrl}/catalogo/marcas`, { nombre });
  }

  // ========== CATEGORÍAS ==========
  /**
   * POST /api/catalogo/categorias
   * Crea una nueva categoría
   */
  createCategoria(nombre: string): Observable<CategoriaDTO> {
    return this.http.post<CategoriaDTO>(`${this.apiUrl}/catalogo/categorias`, { nombre });
  }

  // ========== ESTILOS ==========
  /**
   * POST /api/catalogo/estilos
   * Crea un nuevo estilo
   */
  createEstilo(nombre: string): Observable<EstiloDTO> {
    return this.http.post<EstiloDTO>(`${this.apiUrl}/catalogo/estilos`, { nombre });
  }

  // ========== GÉNEROS ==========
  /**
   * POST /api/catalogo/generos
   * Crea un nuevo género
   */
  createGenero(nombre: string): Observable<GeneroDTO> {
    return this.http.post<GeneroDTO>(`${this.apiUrl}/catalogo/generos`, { nombre });
  }

  // ========== TALLAS ==========
  /**
   * POST /api/catalogo/tallas
   * Crea una nueva talla
   */
  createTalla(nombre: string): Observable<TallaDTO> {
    return this.http.post<TallaDTO>(`${this.apiUrl}/catalogo/tallas`, { nombre });
  }

  // ========== COLORES ==========
  /**
   * POST /api/catalogo/colores
   * Crea un nuevo color
   */
  createColor(nombre: string, codigoHex: string): Observable<ColorDTO> {
    return this.http.post<ColorDTO>(`${this.apiUrl}/catalogo/colores`, {
      nombre,
      codigoHex,
    });
  }

  // ========== UPDATE METHODS ==========
  /**
   * PUT /api/catalogo/marcas/{id}
   * Actualiza una marca existente
   */
  updateMarca(id: number, nombre: string): Observable<MarcaDTO> {
    return this.http.put<MarcaDTO>(`${this.apiUrl}/catalogo/marcas/${id}`, { id, nombre });
  }

  /**
   * PUT /api/catalogo/categorias/{id}
   * Actualiza una categoría existente
   */
  updateCategoria(id: number, nombre: string): Observable<CategoriaDTO> {
    return this.http.put<CategoriaDTO>(`${this.apiUrl}/catalogo/categorias/${id}`, { id, nombre });
  }

  /**
   * PUT /api/catalogo/estilos/{id}
   * Actualiza un estilo existente
   */
  updateEstilo(id: number, nombre: string): Observable<EstiloDTO> {
    return this.http.put<EstiloDTO>(`${this.apiUrl}/catalogo/estilos/${id}`, { id, nombre });
  }

  /**
   * PUT /api/catalogo/generos/{id}
   * Actualiza un género existente
   */
  updateGenero(id: number, nombre: string): Observable<GeneroDTO> {
    return this.http.put<GeneroDTO>(`${this.apiUrl}/catalogo/generos/${id}`, { id, nombre });
  }

  /**
   * DELETE /api/catalogo/estilos/{id}
   * Elimina un estilo existente
   */
  deleteEstilo(id: number): Observable<void> {
    return this.http.delete<void>(`${this.apiUrl}/catalogo/estilos/${id}`);
  }

  /**
   * DELETE /api/catalogo/generos/{id}
   * Elimina un género existente
   */
  deleteGenero(id: number): Observable<void> {
    return this.http.delete<void>(`${this.apiUrl}/catalogo/generos/${id}`);
  }

  /**
   * PUT /api/catalogo/tallas/{id}
   * Actualiza una talla existente
   */
  updateTalla(id: number, nombre: string): Observable<TallaDTO> {
    return this.http.put<TallaDTO>(`${this.apiUrl}/catalogo/tallas/${id}`, { id, nombre });
  }

  /**
   * PUT /api/catalogo/colores/{id}
   * Actualiza un color existente
   */
  updateColor(id: number, nombre: string, codigoHex: string): Observable<ColorDTO> {
    return this.http.put<ColorDTO>(`${this.apiUrl}/catalogo/colores/${id}`, {
      id,
      nombre,
      codigoHex,
    });
  }
}
