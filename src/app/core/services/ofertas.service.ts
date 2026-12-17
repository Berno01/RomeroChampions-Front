import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { OfertaActiva, ResultadoOferta, TipoOferta } from '../models/inventario.models';

/**
 * Ofertas por variante (color + talla), hasta agotar stock.
 * El header X-Usuario-Id lo agrega el authInterceptor; el back exige rol ADMIN.
 */
@Injectable({
  providedIn: 'root',
})
export class OfertasService {
  private http = inject(HttpClient);
  private apiUrl = `${environment.apiUrl}/ofertas`;

  listar(): Observable<OfertaActiva[]> {
    return this.http.get<OfertaActiva[]>(this.apiUrl);
  }

  aplicar(idVariantes: number[], tipo: TipoOferta, valor: number): Observable<ResultadoOferta> {
    return this.http.post<ResultadoOferta>(`${this.apiUrl}/aplicar`, {
      id_variantes: idVariantes,
      tipo,
      valor,
    });
  }

  quitar(idVariantes: number[]): Observable<{ quitadas: number }> {
    return this.http.post<{ quitadas: number }>(`${this.apiUrl}/quitar`, {
      id_variantes: idVariantes,
    });
  }
}
