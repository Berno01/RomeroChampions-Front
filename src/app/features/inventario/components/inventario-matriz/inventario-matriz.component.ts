import {
  ChangeDetectionStrategy,
  Component,
  EventEmitter,
  Input,
  OnChanges,
  Output,
  SimpleChanges,
  computed,
  inject,
  signal,
  PLATFORM_ID,
} from '@angular/core';
import { CommonModule, isPlatformBrowser } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { InventarioService } from '../../../../core/services/inventario.service';
import { OfertasService } from '../../../../core/services/ofertas.service';
import { ToastService } from '../../../../core/services/toast.service';
import {
  DetalleVariante,
  InventarioDetalle,
  TipoOferta,
  getStock,
  ofertaVigente,
  porcentajeOferta,
} from '../../../../core/models/inventario.models';
import { take } from 'rxjs/operators';

interface CeldaSeleccionable {
  color: string;
  talla: string;
  variante: DetalleVariante;
}

interface FilaPreview {
  color: string;
  talla: string;
  precioBase: number;
  costo: number | null;
  stock: number;
  ofertaActual: number | null; // oferta ya cargada (si hay)
  precioOferta: number | null; // nueva oferta; null = sin valor o se omite
  porcentaje: number | null;
  margen: number | null;
  motivo: string | null;
}

@Component({
  selector: 'app-inventario-matriz',
  standalone: true,
  imports: [CommonModule, FormsModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="p-2 md:p-4 bg-gray-50">
      @if (loading()) {
      <div class="flex items-center justify-center py-8">
        <div
          class="h-6 w-6 border-2 border-gray-300 border-t-primary rounded-full animate-spin"
        ></div>
      </div>
      } @else if (detalle()) {
      <!-- Tabs de Sucursales + modo ofertas -->
      <div class="flex flex-wrap items-center justify-center gap-2 mb-3">
        <div class="flex gap-2 overflow-x-auto pb-1 max-w-full">
          @for (sucursal of detalle()?.sucursales ?? []; track sucursal.id_sucursal) {
          <button
            type="button"
            class="px-3 py-1.5 text-xs font-semibold tracking-wider transition-colors whitespace-nowrap rounded-md disabled:opacity-40 disabled:cursor-not-allowed"
            [class.bg-primary]="selectedSucursalId() === sucursal.id_sucursal"
            [class.text-white]="selectedSucursalId() === sucursal.id_sucursal"
            [class.bg-white]="selectedSucursalId() !== sucursal.id_sucursal"
            [class.text-gray-600]="selectedSucursalId() !== sucursal.id_sucursal"
            [class.border]="selectedSucursalId() !== sucursal.id_sucursal"
            [class.border-gray-300]="selectedSucursalId() !== sucursal.id_sucursal"
            [disabled]="modoOfertas() && sucursal.id_sucursal !== 0"
            (click)="selectSucursal(sucursal.id_sucursal)"
          >
            {{ sucursal.nombre_sucursal }}
          </button>
          }
        </div>
        <button
          type="button"
          class="px-3 py-1.5 text-xs font-semibold tracking-wider rounded-md border transition-colors whitespace-nowrap"
          [class.bg-red-600]="modoOfertas()"
          [class.text-white]="modoOfertas()"
          [class.border-red-600]="modoOfertas()"
          [class.bg-white]="!modoOfertas()"
          [class.text-red-600]="!modoOfertas()"
          [class.border-red-300]="!modoOfertas()"
          (click)="toggleModoOfertas()"
        >
          {{ modoOfertas() ? 'SALIR DE OFERTAS' : '% GESTIONAR OFERTAS' }}
        </button>
      </div>

      @if (modoOfertas()) {
      <p class="text-center text-[11px] text-gray-500 mb-2">
        Toca celdas, el nombre de un color o una talla para seleccionar. La oferta es para todas
        las sucursales y se quita sola al agotarse el stock.
      </p>
      }

      <!-- Tabla Matriz -->
      @if (sucursalActual()) {
      <div class="flex justify-center">
        <div
          class="bg-white rounded-lg shadow-sm border border-gray-200 overflow-hidden inline-block max-w-full overflow-x-auto"
        >
          <div class="min-w-max">
            <table class="text-sm">
              <thead class="bg-gray-50 border-b border-gray-200">
                <tr>
                  <th
                    class="px-3 py-2 text-left text-xs font-semibold text-gray-500 uppercase tracking-wider sticky left-0 bg-gray-50 z-10"
                  >
                    @if (modoOfertas()) {
                    <button
                      type="button"
                      class="text-[10px] font-semibold text-red-600 hover:underline"
                      (click)="toggleTodo()"
                    >
                      {{ seleccion().size > 0 ? 'LIMPIAR' : 'TODO' }}
                    </button>
                    } @else { Color }
                  </th>
                  @for (talla of detalle()?.tallas_disponibles ?? []; track talla) {
                  <th
                    class="px-3 py-2 text-center text-xs font-semibold text-gray-500 uppercase tracking-wider"
                    [class.cursor-pointer]="modoOfertas()"
                    [class.hover:text-red-600]="modoOfertas()"
                    (click)="modoOfertas() && toggleTalla(talla)"
                  >
                    {{ talla }}
                  </th>
                  }
                  <th
                    class="px-3 py-2 text-center text-xs font-semibold text-indigo-700 uppercase tracking-wider bg-indigo-50"
                  >
                    Total
                  </th>
                </tr>
              </thead>
              <tbody class="divide-y divide-gray-100">
                @for (color of detalle()?.colores_disponibles ?? []; track color) {
                <tr class="hover:bg-gray-50 transition-colors">
                  <!-- Columna Color -->
                  <td
                    class="px-3 py-2 sticky left-0 bg-white z-10 border-r border-gray-100"
                    [class.cursor-pointer]="modoOfertas()"
                    (click)="modoOfertas() && toggleColor(color)"
                  >
                    <div class="flex items-center gap-2">
                      <div
                        class="w-3 h-3 rounded-full border border-gray-200 flex-shrink-0 shadow-sm"
                        [style.background-color]="getColorHex(color)"
                      ></div>
                      <span
                        class="font-medium text-gray-700 text-xs"
                        [class.hover:text-red-600]="modoOfertas()"
                        >{{ color }}</span
                      >
                    </div>
                    @if (modoOfertas() && preciosColor(color); as pc) {
                    <div class="mt-0.5 pl-5 text-[10px] leading-tight text-gray-500 whitespace-nowrap">
                      P: <span class="font-semibold text-gray-800">{{ pc.precio | number: '1.2-2' }}</span>
                      · C: <span class="font-semibold text-gray-800">{{ pc.costo === null ? '—' : (pc.costo | number: '1.2-2') }}</span>
                    </div>
                    }
                  </td>
                  <!-- Columnas de Tallas -->
                  @for (talla of detalle()?.tallas_disponibles ?? []; track talla) {
                  <td
                    class="px-3 py-2 text-center border-r border-gray-50 last:border-r-0 transition-colors"
                    [class.cursor-pointer]="modoOfertas() && esSeleccionable(color, talla)"
                    [class.cursor-not-allowed]="modoOfertas() && !esSeleccionable(color, talla)"
                    [class.opacity-40]="modoOfertas() && !esSeleccionable(color, talla)"
                    [class.bg-red-50]="estaSeleccionada(color, talla)"
                    [class.ring-2]="estaSeleccionada(color, talla)"
                    [class.ring-inset]="estaSeleccionada(color, talla)"
                    [class.ring-red-500]="estaSeleccionada(color, talla)"
                    (click)="modoOfertas() && toggleCelda(color, talla)"
                  >
                    @if (getStockValue(color, talla) > 0) {
                    <span
                      class="font-bold text-xs"
                      [class.text-red-500]="getStockValue(color, talla) < 5"
                      [class.text-amber-600]="
                        getStockValue(color, talla) >= 5 && getStockValue(color, talla) < 10
                      "
                      [class.text-gray-900]="getStockValue(color, talla) >= 10"
                    >
                      {{ getStockValue(color, talla) }}
                    </span>
                    } @else {
                    <span class="text-gray-200 text-[10px]">0</span>
                    } @if (tieneOferta(color, talla)) {
                    <span
                      class="block mt-0.5 text-[9px] font-bold leading-none text-white bg-red-600 rounded px-1 py-0.5"
                      [title]="'Oferta Bs ' + (getVariante(color, talla)?.precio_oferta | number: '1.2-2')"
                    >
                      -{{ porcentajeCelda(color, talla) }}%
                    </span>
                    }
                  </td>
                  }
                  <!-- Total por Color -->
                  <td class="px-3 py-2 text-center bg-indigo-50">
                    <span class="font-bold text-indigo-700 text-xs">{{
                      getTotalPorColor(color)
                    }}</span>
                  </td>
                </tr>
                }
                <!-- Fila de Totales -->
                <tr class="bg-indigo-50 font-semibold border-t border-indigo-100">
                  <td
                    class="px-3 py-2 text-left sticky left-0 bg-indigo-50 z-10 border-r border-indigo-100"
                  >
                    <span class="text-[10px] uppercase tracking-wider text-indigo-700">Total</span>
                  </td>
                  @for (talla of detalle()?.tallas_disponibles ?? []; track talla) {
                  <td class="px-3 py-2 text-center border-r border-indigo-100 last:border-r-0">
                    <span class="font-bold text-indigo-700 text-xs">{{
                      getTotalPorTalla(talla)
                    }}</span>
                  </td>
                  }
                  <td class="px-3 py-2 text-center bg-indigo-100">
                    <span class="font-bold text-indigo-900 text-sm">{{ getTotalGeneral() }}</span>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </div>
      }

      <!-- Panel de acciones de ofertas -->
      @if (modoOfertas() && seleccion().size > 0) {
      <div class="mt-3 mx-auto max-w-2xl bg-white border border-red-200 rounded-lg shadow-sm p-3">
        <div class="flex flex-wrap items-center justify-between gap-2 mb-3">
          <span class="text-xs font-semibold text-gray-700">
            {{ seleccion().size }} variante(s) seleccionada(s)
          </span>
          <div class="flex rounded-md border border-gray-300 overflow-hidden text-xs font-semibold">
            <button
              type="button"
              class="px-3 py-1.5"
              [class.bg-black]="tipo() === 'PORCENTAJE'"
              [class.text-white]="tipo() === 'PORCENTAJE'"
              (click)="tipo.set('PORCENTAJE')"
            >
              % DESCUENTO
            </button>
            <button
              type="button"
              class="px-3 py-1.5 border-l border-gray-300"
              [class.bg-black]="tipo() === 'PRECIO'"
              [class.text-white]="tipo() === 'PRECIO'"
              (click)="tipo.set('PRECIO')"
            >
              PRECIO FIJO
            </button>
          </div>
        </div>

        <div class="flex items-center gap-2 mb-3">
          <span class="text-sm font-semibold text-gray-500">{{ tipo() === 'PRECIO' ? 'Bs.' : '%' }}</span>
          <input
            type="number"
            min="0"
            step="0.01"
            class="w-full px-3 py-2 border border-gray-300 rounded-md text-base md:text-sm focus:outline-none focus:ring-2 focus:ring-red-500"
            [placeholder]="tipo() === 'PRECIO' ? 'Precio de oferta' : 'Porcentaje de descuento'"
            [ngModel]="valor()"
            (ngModelChange)="valor.set($event)"
          />
        </div>

        @if (preview().length > 0) {
        <div class="max-h-56 overflow-y-auto border border-gray-100 rounded mb-3">
          <table class="w-full text-[11px]">
            <thead class="bg-gray-50 text-gray-500 uppercase sticky top-0">
              <tr>
                <th class="px-2 py-1 text-left">Variante</th>
                <th class="px-2 py-1 text-center">Stock</th>
                <th class="px-2 py-1 text-right">Costo</th>
                <th class="px-2 py-1 text-right">Precio</th>
                <th class="px-2 py-1 text-right">Oferta</th>
                <th class="px-2 py-1 text-right">Ganancia</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-gray-50">
              @for (fila of preview(); track fila.color + fila.talla) {
              <tr>
                <td class="px-2 py-1 text-gray-700">{{ fila.color }} · {{ fila.talla }}</td>
                <td class="px-2 py-1 text-center text-gray-600">{{ fila.stock }}</td>
                <td class="px-2 py-1 text-right text-gray-700">
                  {{ fila.costo === null ? '—' : (fila.costo | number: '1.2-2') }}
                </td>
                <td
                  class="px-2 py-1 text-right"
                  [class.text-gray-400]="fila.precioOferta !== null"
                  [class.line-through]="fila.precioOferta !== null"
                  [class.text-gray-900]="fila.precioOferta === null"
                  [class.font-semibold]="fila.precioOferta === null"
                >
                  {{ fila.precioBase | number: '1.2-2' }}
                </td>
                @if (fila.motivo) {
                <td colspan="2" class="px-2 py-1 text-right text-amber-600">{{ fila.motivo }}</td>
                } @else {
                <td class="px-2 py-1 text-right">
                  @if (fila.precioOferta !== null) {
                  <span class="font-bold text-red-600">{{ fila.precioOferta | number: '1.2-2' }}</span>
                  <span class="text-gray-400">(-{{ fila.porcentaje }}%)</span>
                  } @else if (fila.ofertaActual !== null) {
                  <span class="text-red-500" title="Oferta cargada actualmente">
                    {{ fila.ofertaActual | number: '1.2-2' }} (actual)
                  </span>
                  } @else {
                  <span class="text-gray-300">—</span>
                  }
                </td>
                <td
                  class="px-2 py-1 text-right"
                  [class.text-red-600]="fila.margen !== null && fila.margen < 0"
                  [class.font-bold]="fila.margen !== null && fila.margen < 0"
                  [class.text-green-700]="fila.margen !== null && fila.margen >= 0"
                >
                  {{ fila.margen === null ? '—' : (fila.margen | number: '1.2-2') }}
                </td>
                }
              </tr>
              }
            </tbody>
          </table>
        </div>
        @if (hayBajoCosto()) {
        <p class="text-[11px] text-red-600 mb-2">
          ⚠ Hay variantes que quedarían por debajo del costo.
        </p>
        } }

        <div class="flex flex-wrap justify-end gap-2">
          <button
            type="button"
            class="px-3 py-2 text-xs font-semibold tracking-wider text-gray-500 hover:text-black"
            [disabled]="guardando()"
            (click)="limpiarSeleccion()"
          >
            CANCELAR
          </button>
          <button
            type="button"
            class="px-3 py-2 text-xs font-semibold tracking-wider border border-gray-300 rounded-md hover:bg-gray-50 disabled:opacity-40 disabled:cursor-not-allowed"
            [disabled]="guardando() || seleccionConOferta().length === 0"
            (click)="quitarOferta()"
          >
            QUITAR OFERTA ({{ seleccionConOferta().length }})
          </button>
          <button
            type="button"
            class="px-4 py-2 text-xs font-semibold tracking-wider bg-red-600 text-white rounded-md disabled:bg-gray-300 disabled:cursor-not-allowed"
            [disabled]="guardando() || aplicables() === 0"
            (click)="aplicarOferta()"
          >
            {{ guardando() ? 'GUARDANDO...' : 'APLICAR OFERTA (' + aplicables() + ')' }}
          </button>
        </div>
      </div>
      } }
    </div>
  `,
})
export class InventarioMatrizComponent implements OnChanges {
  @Input({ required: true }) idModelo!: number;
  /** Se emite cuando cambian ofertas, para que el listado central se refresque. */
  @Output() ofertasCambiadas = new EventEmitter<void>();

  private inventarioService = inject(InventarioService);
  private ofertasService = inject(OfertasService);
  private toast = inject(ToastService);
  private platformId = inject(PLATFORM_ID);

  // Signals
  detalle = signal<InventarioDetalle | null>(null);
  loading = signal<boolean>(true);
  selectedSucursalId = signal<number>(0); // 0 = Global por defecto

  // Ofertas
  modoOfertas = signal<boolean>(false);
  seleccion = signal<Set<string>>(new Set()); // claves "color||talla"
  tipo = signal<TipoOferta>('PORCENTAJE');
  valor = signal<number | null>(null);
  guardando = signal<boolean>(false);

  // Computed
  sucursalActual = computed(() => {
    const det = this.detalle();
    if (!det) return null;
    return det.sucursales.find((s) => s.id_sucursal === this.selectedSucursalId()) || null;
  });

  /** Matriz "Global": de ahí salen precio, oferta y stock global (iguales en todas las sucursales). */
  private matrizGlobal = computed(() => {
    const det = this.detalle();
    if (!det) return null;
    return (det.sucursales.find((s) => s.id_sucursal === 0) ?? det.sucursales[0])?.matriz_color_talla ?? null;
  });

  private celdasSeleccionadas = computed<CeldaSeleccionable[]>(() => {
    const result: CeldaSeleccionable[] = [];
    for (const clave of this.seleccion()) {
      const [color, talla] = clave.split('||');
      const variante = this.getVariante(color, talla);
      if (variante && variante.id_variante > 0) result.push({ color, talla, variante });
    }
    return result;
  });

  seleccionConOferta = computed(() =>
    this.celdasSeleccionadas().filter((c) => c.variante.precio_oferta != null),
  );

  preview = computed<FilaPreview[]>(() => {
    const valor = Number(this.valor());
    const tieneValor = !!valor && !isNaN(valor) && valor > 0;
    const tipo = this.tipo();

    return this.celdasSeleccionadas().map(({ color, talla, variante }) => {
      const base = variante.precio_base ?? 0;
      const costo = variante.costo ?? null;
      const ofertaActual = ofertaVigente(variante) ? variante.precio_oferta ?? null : null;
      const fila: FilaPreview = {
        color,
        talla,
        precioBase: base,
        costo,
        stock: variante.stock_global ?? 0,
        ofertaActual,
        precioOferta: null,
        porcentaje: null,
        // Sin valor escrito: ganancia con el precio que rige hoy (oferta actual o precio base)
        margen: costo !== null ? this.redondear((ofertaActual ?? base) - costo) : null,
        motivo: null,
      };
      if (!tieneValor) return fila;
      if ((variante.stock_global ?? 0) <= 0) {
        fila.motivo = 'Sin stock: se omite';
        return fila;
      }
      if (tipo === 'PORCENTAJE' && valor >= 100) {
        fila.motivo = 'El % debe ser menor a 100';
        return fila;
      }
      const oferta =
        tipo === 'PORCENTAJE' ? this.redondear(base * (1 - valor / 100)) : this.redondear(valor);
      if (oferta <= 0 || oferta >= base) {
        fila.motivo = 'Debe ser menor al precio base';
        return fila;
      }
      fila.precioOferta = oferta;
      fila.porcentaje = porcentajeOferta(base, oferta);
      fila.margen = variante.costo != null ? this.redondear(oferta - variante.costo) : null;
      return fila;
    });
  });

  aplicables = computed(() => this.preview().filter((f) => f.precioOferta !== null).length);

  hayBajoCosto = computed(() =>
    this.preview().some((f) => f.precioOferta !== null && f.margen !== null && f.margen < 0),
  );

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['idModelo'] && this.idModelo) {
      this.loadDetalle();
    }
  }

  private loadDetalle(mostrarSpinner = true): void {
    if (!isPlatformBrowser(this.platformId)) return;

    if (mostrarSpinner) this.loading.set(true);
    this.inventarioService
      .getInventarioDetalle(this.idModelo)
      .pipe(take(1))
      .subscribe({
        next: (detalle) => {
          // Ordenar tallas según requerimiento: S, M, L, XL, 36, 38, 40, 42, 44, 46, 48
          if (detalle && detalle.tallas_disponibles) {
            const ordenTallas = ['S', 'M', 'L', 'XL', '36', '38', '40', '42', '44', '46', '48'];

            detalle.tallas_disponibles.sort((a, b) => {
              const indexA = ordenTallas.indexOf(a);
              const indexB = ordenTallas.indexOf(b);

              // Si ambos están en la lista definida
              if (indexA !== -1 && indexB !== -1) {
                return indexA - indexB;
              }

              // Si solo A está en la lista, va primero
              if (indexA !== -1) return -1;

              // Si solo B está en la lista, va primero
              if (indexB !== -1) return 1;

              // Si ninguno está, orden alfanumérico natural
              return a.localeCompare(b, undefined, { numeric: true });
            });
          }

          this.detalle.set(detalle);
          this.loading.set(false);
        },
        error: (err) => {
          console.error('Error cargando detalle de inventario:', err);
          this.loading.set(false);
        },
      });
  }

  selectSucursal(idSucursal: number): void {
    this.selectedSucursalId.set(idSucursal);
  }

  getStockValue(color: string, talla: string): number {
    const sucursal = this.sucursalActual();
    if (!sucursal) return 0;
    return getStock(sucursal.matriz_color_talla, color, talla);
  }

  getColorHex(color: string): string {
    const sucursal = this.sucursalActual();
    if (!sucursal) return '#000000';

    const det = this.detalle();
    if (!det) return '#000000';

    // Buscar en cualquier talla para obtener el código hex del color
    for (const talla of det.tallas_disponibles) {
      const variante = sucursal.matriz_color_talla[color]?.[talla];
      if (variante?.codigo_hex_color) {
        return variante.codigo_hex_color;
      }
    }
    return '#000000';
  }

  getTotalPorColor(color: string): number {
    const det = this.detalle();
    if (!det) return 0;

    return det.tallas_disponibles.reduce((sum, talla) => {
      return sum + this.getStockValue(color, talla);
    }, 0);
  }

  getTotalPorTalla(talla: string): number {
    const det = this.detalle();
    if (!det) return 0;

    return det.colores_disponibles.reduce((sum, color) => {
      return sum + this.getStockValue(color, talla);
    }, 0);
  }

  getTotalGeneral(): number {
    const det = this.detalle();
    if (!det) return 0;

    return det.colores_disponibles.reduce((sum, color) => {
      return sum + this.getTotalPorColor(color);
    }, 0);
  }

  // ==================== Ofertas ====================

  getVariante(color: string, talla: string): DetalleVariante | undefined {
    return this.matrizGlobal()?.[color]?.[talla];
  }

  /** Precio y costo del color (iguales en todas sus tallas): para decidir la oferta sin calcular. */
  preciosColor(color: string): { precio: number; costo: number | null } | null {
    const fila = this.matrizGlobal()?.[color];
    if (!fila) return null;
    const v = Object.values(fila).find((x) => x && x.id_variante > 0 && x.precio_base != null);
    return v ? { precio: v.precio_base!, costo: v.costo ?? null } : null;
  }

  tieneOferta(color: string, talla: string): boolean {
    return ofertaVigente(this.getVariante(color, talla));
  }

  porcentajeCelda(color: string, talla: string): number {
    const v = this.getVariante(color, talla);
    if (!v || v.precio_base == null || v.precio_oferta == null) return 0;
    return porcentajeOferta(v.precio_base, v.precio_oferta);
  }

  /** Se puede elegir si la variante existe y tiene stock global (para poner oferta) u oferta (para quitarla). */
  esSeleccionable(color: string, talla: string): boolean {
    const v = this.getVariante(color, talla);
    if (!v || !v.id_variante) return false;
    return (v.stock_global ?? 0) > 0 || v.precio_oferta != null;
  }

  estaSeleccionada(color: string, talla: string): boolean {
    return this.seleccion().has(this.clave(color, talla));
  }

  toggleModoOfertas(): void {
    const activar = !this.modoOfertas();
    this.modoOfertas.set(activar);
    this.limpiarSeleccion();
    // La oferta y su regla de stock son globales: se trabaja sobre la vista Global
    if (activar) this.selectedSucursalId.set(0);
  }

  toggleCelda(color: string, talla: string): void {
    if (!this.esSeleccionable(color, talla)) return;
    const sel = new Set(this.seleccion());
    const k = this.clave(color, talla);
    sel.has(k) ? sel.delete(k) : sel.add(k);
    this.seleccion.set(sel);
  }

  toggleColor(color: string): void {
    this.toggleGrupo((this.detalle()?.tallas_disponibles ?? []).map((t) => [color, t]));
  }

  toggleTalla(talla: string): void {
    this.toggleGrupo((this.detalle()?.colores_disponibles ?? []).map((c) => [c, talla]));
  }

  toggleTodo(): void {
    if (this.seleccion().size > 0) {
      this.limpiarSeleccion();
      return;
    }
    const det = this.detalle();
    if (!det) return;
    const pares: [string, string][] = [];
    det.colores_disponibles.forEach((c) => det.tallas_disponibles.forEach((t) => pares.push([c, t])));
    this.toggleGrupo(pares);
  }

  limpiarSeleccion(): void {
    this.seleccion.set(new Set());
    this.valor.set(null);
  }

  aplicarOferta(): void {
    const filas = this.preview();
    const ids = this.celdasSeleccionadas()
      .filter((c) => filas.some((f) => f.color === c.color && f.talla === c.talla && f.precioOferta !== null))
      .map((c) => c.variante.id_variante);
    const valor = Number(this.valor());
    if (ids.length === 0 || !valor) return;

    if (
      this.hayBajoCosto() &&
      !confirm('Algunas variantes quedarán por debajo del costo. ¿Aplicar la oferta igualmente?')
    ) {
      return;
    }

    this.guardando.set(true);
    this.ofertasService
      .aplicar(ids, this.tipo(), valor)
      .pipe(take(1))
      .subscribe({
        next: (res) => {
          this.guardando.set(false);
          if (res.aplicadas > 0) {
            this.toast.success(`Oferta aplicada a ${res.aplicadas} variante(s).`);
          }
          if (res.omitidas?.length) {
            this.toast.warning(
              `${res.omitidas.length} omitida(s): ${res.omitidas[0].motivo}`,
              5000,
            );
          }
          this.trasCambio();
        },
        error: (err) => this.onError(err, 'No se pudo aplicar la oferta.'),
      });
  }

  quitarOferta(): void {
    const ids = this.seleccionConOferta().map((c) => c.variante.id_variante);
    if (ids.length === 0) return;
    if (!confirm(`¿Quitar la oferta de ${ids.length} variante(s)?`)) return;

    this.guardando.set(true);
    this.ofertasService
      .quitar(ids)
      .pipe(take(1))
      .subscribe({
        next: (res) => {
          this.guardando.set(false);
          this.toast.success(`Oferta quitada de ${res.quitadas} variante(s).`);
          this.trasCambio();
        },
        error: (err) => this.onError(err, 'No se pudo quitar la oferta.'),
      });
  }

  private trasCambio(): void {
    this.limpiarSeleccion();
    this.loadDetalle(false);
    this.ofertasCambiadas.emit();
  }

  private onError(err: any, mensaje: string): void {
    this.guardando.set(false);
    console.error(mensaje, err);
    this.toast.error(err?.error?.error ?? mensaje, 5000);
  }

  /** Si todas las seleccionables del grupo ya están elegidas, las quita; si no, agrega las que faltan. */
  private toggleGrupo(pares: [string, string][]): void {
    const claves = pares
      .filter(([c, t]) => this.esSeleccionable(c, t))
      .map(([c, t]) => this.clave(c, t));
    if (claves.length === 0) return;
    const sel = new Set(this.seleccion());
    const todas = claves.every((k) => sel.has(k));
    claves.forEach((k) => (todas ? sel.delete(k) : sel.add(k)));
    this.seleccion.set(sel);
  }

  private clave(color: string, talla: string): string {
    return `${color}||${talla}`;
  }

  private redondear(valor: number): number {
    return Math.round(valor * 100) / 100;
  }
}
