import {
  ChangeDetectionStrategy,
  Component,
  OnInit,
  PLATFORM_ID,
  computed,
  inject,
  signal,
} from '@angular/core';
import { CommonModule, isPlatformBrowser } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { take } from 'rxjs/operators';
import { OfertasService } from '../../../../core/services/ofertas.service';
import { ToastService } from '../../../../core/services/toast.service';
import { OfertaActiva } from '../../../../core/models/inventario.models';

/**
 * Listado central de ofertas: responde "¿qué está en oferta ahora?" sin abrir modelo por modelo.
 * Las ofertas se crean desde la matriz de cada modelo (modo "Gestionar ofertas").
 */
@Component({
  selector: 'app-ofertas-activas',
  standalone: true,
  imports: [CommonModule, FormsModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="space-y-4">
      <div class="flex flex-col sm:flex-row gap-3 sm:items-center sm:justify-between">
        <input
          type="text"
          placeholder="Buscar modelo, color o talla..."
          class="w-full sm:max-w-sm px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-black text-base md:text-sm"
          [ngModel]="busqueda()"
          (ngModelChange)="busqueda.set($event)"
        />
        <div class="flex items-center gap-3">
          <span class="text-xs text-gray-500">
            {{ filtradas().length }} variante(s) · {{ modelosDistintos() }} modelo(s)
          </span>
          <button
            type="button"
            class="px-3 py-2 text-xs font-semibold tracking-wider border border-gray-300 rounded-md bg-white hover:bg-gray-50 disabled:opacity-40 disabled:cursor-not-allowed"
            [disabled]="guardando() || seleccion().size === 0"
            (click)="quitarSeleccionadas()"
          >
            QUITAR OFERTA ({{ seleccion().size }})
          </button>
        </div>
      </div>

      @if (loading()) {
      <div class="flex items-center justify-center py-24">
        <div class="h-12 w-12 border-4 border-gray-300 border-t-primary rounded-full animate-spin"></div>
      </div>
      } @else if (filtradas().length === 0) {
      <div class="text-center py-24 text-gray-500">
        <div class="text-5xl mb-3">🏷️</div>
        <p class="text-lg">No hay ofertas cargadas</p>
        <p class="text-xs mt-1">
          Abre un modelo en la pestaña Inventario y usa “Gestionar ofertas”.
        </p>
      </div>
      } @else {
      <!-- Desktop -->
      <div class="hidden md:block bg-white rounded-lg shadow-sm border border-gray-200 overflow-hidden">
        <table class="w-full text-sm">
          <thead class="bg-gray-50 border-b border-gray-200 text-xs text-gray-500 uppercase tracking-wider">
            <tr>
              <th class="px-3 py-3 w-10">
                <input
                  type="checkbox"
                  class="h-4 w-4 accent-black"
                  [checked]="todasSeleccionadas()"
                  (change)="toggleTodas()"
                />
              </th>
              <th class="px-3 py-3 text-left">Modelo</th>
              <th class="px-3 py-3 text-left">Color</th>
              <th class="px-3 py-3 text-center">Talla</th>
              <th class="px-3 py-3 text-right">Precio</th>
              <th class="px-3 py-3 text-right">Oferta</th>
              <th class="px-3 py-3 text-right">Margen</th>
              <th class="px-3 py-3 text-center">Stock</th>
              <th class="px-3 py-3 text-center">Estado</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-gray-100">
            @for (o of filtradas(); track o.id_variante) {
            <tr class="hover:bg-gray-50 cursor-pointer" (click)="toggle(o.id_variante)">
              <td class="px-3 py-2 text-center" (click)="$event.stopPropagation()">
                <input
                  type="checkbox"
                  class="h-4 w-4 accent-black"
                  [checked]="seleccion().has(o.id_variante)"
                  (change)="toggle(o.id_variante)"
                />
              </td>
              <td class="px-3 py-2">
                <div class="flex items-center gap-3">
                  @if (o.foto_url) {
                  <img [src]="o.foto_url" [alt]="o.nombre_modelo" loading="lazy" class="w-9 h-9 object-cover rounded" />
                  } @else {
                  <div class="w-9 h-9 bg-gray-100 rounded"></div>
                  }
                  <div>
                    <div class="font-semibold text-gray-900">{{ o.nombre_modelo }}</div>
                    @if (o.codigo_modelo_color) {
                    <div class="text-[11px] text-gray-400">{{ o.codigo_modelo_color }}</div>
                    }
                  </div>
                </div>
              </td>
              <td class="px-3 py-2">
                <div class="flex items-center gap-2">
                  <span
                    class="w-3 h-3 rounded-full border border-gray-200"
                    [style.background-color]="o.codigo_hex_color || '#000'"
                  ></span>
                  <span class="text-gray-700">{{ o.nombre_color }}</span>
                </div>
              </td>
              <td class="px-3 py-2 text-center font-medium">{{ o.nombre_talla }}</td>
              <td class="px-3 py-2 text-right text-gray-400 line-through">
                {{ o.precio_base | number: '1.2-2' }}
              </td>
              <td class="px-3 py-2 text-right">
                <span class="font-bold text-red-600">{{ o.precio_oferta | number: '1.2-2' }}</span>
                <span class="ml-1 text-[11px] text-gray-400">-{{ o.porcentaje }}%</span>
              </td>
              <td
                class="px-3 py-2 text-right"
                [class.text-red-600]="margen(o) !== null && margen(o)! < 0"
                [class.font-bold]="margen(o) !== null && margen(o)! < 0"
              >
                {{ margen(o) === null ? '—' : (margen(o) | number: '1.2-2') }}
              </td>
              <td class="px-3 py-2 text-center font-bold">{{ o.stock_global }}</td>
              <td class="px-3 py-2 text-center">
                @if (o.vigente) {
                <span class="px-2 py-0.5 text-[11px] font-semibold rounded-full bg-green-100 text-green-800">Vigente</span>
                } @else {
                <span
                  class="px-2 py-0.5 text-[11px] font-semibold rounded-full bg-amber-100 text-amber-800"
                  title="El precio base bajó por debajo de la oferta: no se aplica"
                  >No aplica</span
                >
                }
              </td>
            </tr>
            }
          </tbody>
        </table>
      </div>

      <!-- Mobile -->
      <div class="md:hidden space-y-3">
        <label class="flex items-center gap-2 text-xs text-gray-600 px-1">
          <input
            type="checkbox"
            class="h-4 w-4 accent-black"
            [checked]="todasSeleccionadas()"
            (change)="toggleTodas()"
          />
          Seleccionar todas
        </label>
        @for (o of filtradas(); track o.id_variante) {
        <div
          class="bg-white rounded-lg border p-3 flex gap-3"
          [class.border-red-400]="seleccion().has(o.id_variante)"
          [class.border-gray-200]="!seleccion().has(o.id_variante)"
          (click)="toggle(o.id_variante)"
        >
          <input
            type="checkbox"
            class="h-5 w-5 mt-1 accent-black flex-shrink-0"
            [checked]="seleccion().has(o.id_variante)"
            (click)="$event.stopPropagation()"
            (change)="toggle(o.id_variante)"
          />
          <div class="flex-1 min-w-0">
            <div class="font-semibold text-gray-900 truncate">{{ o.nombre_modelo }}</div>
            <div class="text-xs text-gray-500">{{ o.nombre_color }} · Talla {{ o.nombre_talla }} · Stock {{ o.stock_global }}</div>
            <div class="mt-1 text-sm">
              <span class="text-gray-400 line-through mr-2">Bs {{ o.precio_base | number: '1.2-2' }}</span>
              <span class="font-bold text-red-600">Bs {{ o.precio_oferta | number: '1.2-2' }}</span>
              <span class="text-[11px] text-gray-400 ml-1">-{{ o.porcentaje }}%</span>
            </div>
            @if (!o.vigente) {
            <div class="text-[11px] text-amber-700 mt-1">No aplica: el precio base es menor a la oferta</div>
            }
          </div>
        </div>
        }
      </div>
      }
    </div>
  `,
})
export class OfertasActivasComponent implements OnInit {
  private ofertasService = inject(OfertasService);
  private toast = inject(ToastService);
  private platformId = inject(PLATFORM_ID);

  ofertas = signal<OfertaActiva[]>([]);
  loading = signal<boolean>(true);
  guardando = signal<boolean>(false);
  busqueda = signal<string>('');
  seleccion = signal<Set<number>>(new Set());

  filtradas = computed(() => {
    const q = this.busqueda().trim().toLowerCase();
    if (!q) return this.ofertas();
    return this.ofertas().filter((o) =>
      `${o.nombre_modelo} ${o.nombre_color} ${o.nombre_talla} ${o.codigo_modelo_color ?? ''}`
        .toLowerCase()
        .includes(q),
    );
  });

  modelosDistintos = computed(() => new Set(this.filtradas().map((o) => o.id_modelo)).size);

  todasSeleccionadas = computed(
    () =>
      this.filtradas().length > 0 && this.filtradas().every((o) => this.seleccion().has(o.id_variante)),
  );

  ngOnInit(): void {
    this.cargar();
  }

  cargar(): void {
    if (!isPlatformBrowser(this.platformId)) return;
    this.loading.set(true);
    this.ofertasService
      .listar()
      .pipe(take(1))
      .subscribe({
        next: (items) => {
          this.ofertas.set(items ?? []);
          this.seleccion.set(new Set());
          this.loading.set(false);
        },
        error: (err) => {
          console.error('Error cargando ofertas:', err);
          this.toast.error(err?.error?.error ?? 'No se pudieron cargar las ofertas.');
          this.loading.set(false);
        },
      });
  }

  margen(o: OfertaActiva): number | null {
    return o.costo == null ? null : Math.round((o.precio_oferta - o.costo) * 100) / 100;
  }

  toggle(idVariante: number): void {
    const sel = new Set(this.seleccion());
    sel.has(idVariante) ? sel.delete(idVariante) : sel.add(idVariante);
    this.seleccion.set(sel);
  }

  toggleTodas(): void {
    if (this.todasSeleccionadas()) {
      this.seleccion.set(new Set());
    } else {
      this.seleccion.set(new Set(this.filtradas().map((o) => o.id_variante)));
    }
  }

  quitarSeleccionadas(): void {
    const ids = Array.from(this.seleccion());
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
          this.cargar();
        },
        error: (err) => {
          this.guardando.set(false);
          this.toast.error(err?.error?.error ?? 'No se pudo quitar la oferta.');
        },
      });
  }
}
