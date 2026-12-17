import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { EMPTY, Observable, concat, of } from 'rxjs';
import { catchError, map, tap } from 'rxjs/operators';
import { environment } from '../../../../environments/environment';
import {
  ColorDTO,
  DetallePrendaDTO,
  ResumenPrendaDTO,
  TallaDTO,
} from '../../../core/models/catalogo.models';

@Injectable({
  providedIn: 'root',
})
export class CatalogService {
  private http = inject(HttpClient);
  private apiUrl = environment.apiUrl;
  private catalogCache = new Map<number, ResumenPrendaDTO[]>();

  getCatalog(idSucursal: number): Observable<ResumenPrendaDTO[]> {
    const hasCachedCatalog = this.catalogCache.has(idSucursal);
    const cachedCatalog = this.catalogCache.get(idSucursal);
    const request$ = this.http
      .get<ApiResumenPrendaDTO[]>(`${this.apiUrl}/inventario/catalogo`, {
        params: { idSucursal: idSucursal.toString() },
      })
      .pipe(
        map((items) => items.map((item) => this.mapToResumenPrenda(item))),
        tap((items) => this.catalogCache.set(idSucursal, items)),
      );

    if (!hasCachedCatalog) {
      return request$;
    }

    return concat(
      of(cachedCatalog!),
      request$.pipe(
        catchError((error) => {
          console.error('Error actualizando catálogo:', error);
          return EMPTY;
        }),
      ),
    );
  }

  getProductDetail(idModelo: number, idSucursal: number): Observable<DetallePrendaDTO> {
    return this.http
      .get<ApiDetallePrendaDTO>(`${this.apiUrl}/inventario/catalogo/${idModelo}`, {
        params: { idSucursal: idSucursal.toString() },
      })
      .pipe(map((item) => this.mapToDetallePrenda(item)));
  }

  private mapToResumenPrenda(item: ApiResumenPrendaDTO): ResumenPrendaDTO {
    return {
      idModelo: item.id_modelo ?? item.idModelo ?? 0,
      nombreModelo: item.nombre_modelo ?? item.nombreModelo ?? '',
      nombreMarca: item.nombre_marca ?? item.nombreMarca ?? '',
      nombreCategoria: item.nombre_categoria ?? item.nombreCategoria ?? '',
      fotoPortada: item.foto_portada ?? item.fotoPortada ?? '',
      precio: item.precio ?? 0,
      precioMaximo: item.precio_maximo ?? item.precioMaximo ?? item.precio ?? 0,
      stockTotal: item.stock_total ?? item.stockTotal ?? 0,
      pocasUnidades: item.pocas_unidades ?? item.pocasUnidades ?? false,
      codigos: item.codigos ?? [],
      tallas: item.tallas ?? [],
      enOferta: item.en_oferta ?? item.enOferta ?? false,
    };
  }

  private mapToDetallePrenda(item: ApiDetallePrendaDTO): DetallePrendaDTO {
    return {
      idModelo: item.idModelo ?? item.id_modelo ?? 0,
      nombreModelo: item.nombreModelo ?? item.nombre_modelo ?? '',
      nombreMarca: item.nombreMarca ?? item.nombre_marca ?? '',
      nombreCategoria: item.nombreCategoria ?? item.nombre_categoria ?? '',
      nombreEstilo: item.nombreEstilo ?? item.nombre_estilo ?? '',
      precio: item.precio ?? 0,
      stockTotalSucursal: item.stockTotalSucursal ?? item.stock_total_sucursal ?? 0,
      colores: (item.colores ?? []).map((color) => this.mapToColor(color)),
    };
  }

  private mapToColor(color: ApiColorDTO): ColorDTO {
    const fotos = (color.fotos ?? []).filter((url) => !!url);
    const portada = fotos[0] ?? color.fotoUrl ?? color.foto_url ?? '';

    return {
      nombreColor: color.nombreColor ?? color.nombre_color ?? '',
      codigoHex: color.codigoHex ?? color.codigo_hex ?? '#000000',
      fotoUrl: portada,
      fotos,
      codigo: color.codigo ?? undefined,
      precio: color.precio ?? undefined,
      tallas: (color.tallas ?? []).map((talla) => this.mapToTalla(talla)),
    };
  }

  private mapToTalla(talla: ApiTallaDTO): TallaDTO {
    return {
      idVariante: talla.idVariante ?? talla.id_variante ?? 0,
      nombreTalla: talla.nombreTalla ?? talla.nombre_talla ?? '',
      stock: talla.stock ?? 0,
      precioOferta: talla.precio_oferta ?? talla.precioOferta ?? null,
    };
  }
}

type ApiResumenPrendaDTO = {
  idModelo?: number;
  id_modelo?: number;
  nombreModelo?: string;
  nombre_modelo?: string;
  nombreMarca?: string;
  nombre_marca?: string;
  nombreCategoria?: string;
  nombre_categoria?: string;
  fotoPortada?: string;
  foto_portada?: string;
  precio?: number;
  precioMaximo?: number;
  precio_maximo?: number;
  stockTotal?: number;
  stock_total?: number;
  pocasUnidades?: boolean;
  pocas_unidades?: boolean;
  codigos?: string[];
  tallas?: string[];
  enOferta?: boolean;
  en_oferta?: boolean;
};

type ApiDetallePrendaDTO = {
  idModelo?: number;
  id_modelo?: number;
  nombreModelo?: string;
  nombre_modelo?: string;
  nombreMarca?: string;
  nombre_marca?: string;
  nombreCategoria?: string;
  nombre_categoria?: string;
  nombreEstilo?: string;
  nombre_estilo?: string;
  precio?: number;
  stockTotalSucursal?: number;
  stock_total_sucursal?: number;
  colores?: ApiColorDTO[];
};

type ApiColorDTO = {
  nombreColor?: string;
  nombre_color?: string;
  codigoHex?: string;
  codigo_hex?: string;
  fotoUrl?: string;
  foto_url?: string;
  fotos?: string[];
  codigo?: string;
  precio?: number;
  tallas?: ApiTallaDTO[];
};

type ApiTallaDTO = {
  idVariante?: number;
  id_variante?: number;
  nombreTalla?: string;
  nombre_talla?: string;
  stock?: number;
  precioOferta?: number | null;
  precio_oferta?: number | null;
};
