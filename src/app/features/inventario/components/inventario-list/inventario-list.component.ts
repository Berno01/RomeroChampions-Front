import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  OnInit,
  inject,
  signal,
  computed,
  PLATFORM_ID,
} from '@angular/core';
import { CommonModule, isPlatformBrowser } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { InventarioService } from '../../../../core/services/inventario.service';
import { InventarioItem } from '../../../../core/models/inventario.models';
import { InventarioMatrizComponent } from '../inventario-matriz/inventario-matriz.component';
import { OfertasActivasComponent } from '../ofertas-activas/ofertas-activas.component';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';

type CategoriaFiltro = string;

const normalizar = (valor: string): string =>
  (valor || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]/g, '');

@Component({
  selector: 'app-inventario-list',
  standalone: true,
  imports: [CommonModule, FormsModule, InventarioMatrizComponent, OfertasActivasComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="h-[calc(100vh-5rem)] flex flex-col bg-gray-50">
      <!-- Header -->
      <div class="bg-white border-b border-gray-200">
        <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
          <!-- Pestañas -->
          <div class="flex gap-6 border-b border-gray-200 mb-4 -mt-1">
            <button
              type="button"
              class="pb-2 text-xs md:text-sm font-semibold tracking-wider border-b-2 -mb-px transition-colors"
              [class.border-black]="vista() === 'inventario'"
              [class.text-black]="vista() === 'inventario'"
              [class.border-transparent]="vista() !== 'inventario'"
              [class.text-gray-400]="vista() !== 'inventario'"
              (click)="vista.set('inventario')"
            >
              INVENTARIO
            </button>
            <button
              type="button"
              class="pb-2 text-xs md:text-sm font-semibold tracking-wider border-b-2 -mb-px transition-colors"
              [class.border-red-600]="vista() === 'ofertas'"
              [class.text-red-600]="vista() === 'ofertas'"
              [class.border-transparent]="vista() !== 'ofertas'"
              [class.text-gray-400]="vista() !== 'ofertas'"
              (click)="vista.set('ofertas')"
            >
              OFERTAS ACTIVAS
            </button>
          </div>

          <!-- Filtros Principales -->
          @if (vista() === 'inventario') {
          <div class="space-y-3">
            <!-- Búsqueda -->
            <div class="relative">
              <input
                type="text"
                placeholder="Buscar por nombre o código..."
                class="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-black text-sm"
                [(ngModel)]="searchTerm"
                (keydown.enter)="abrirPrimerResultado()"
              />
              @if (searchTerm()) {
              <button
                type="button"
                class="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
                (click)="clearSearch()"
              >
                ✕
              </button>
              }
            </div>

            <!-- Pills de Categoría -->
            <div class="flex flex-wrap gap-2">
              @for (cat of categoriasDisponibles(); track cat) {
              <button
                type="button"
                class="px-4 py-2 text-xs md:text-sm font-semibold tracking-wider transition-all"
                [class.bg-primary]="categoriaSeleccionada() === cat"
                [class.text-white]="categoriaSeleccionada() === cat"
                [class.bg-white]="categoriaSeleccionada() !== cat"
                [class.text-gray-700]="categoriaSeleccionada() !== cat"
                [class.border]="categoriaSeleccionada() !== cat"
                [class.border-gray-300]="categoriaSeleccionada() !== cat"
                (click)="selectCategoria(cat)"
              >
                {{ cat }}
              </button>
              }
            </div>

            <!-- Filtros Avanzados -->
            <div class="flex flex-col sm:flex-row gap-3">
              <!-- Marca -->
              <select
                class="flex-1 px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-black text-sm bg-white"
                [(ngModel)]="marcaSeleccionada"
                (ngModelChange)="onFilterChange()"
              >
                <option value="">Todas las marcas</option>
                @for (marca of marcasDisponibles(); track marca) {
                <option [value]="marca">{{ marca }}</option>
                }
              </select>

              <!-- Estilo -->
              <select
                class="flex-1 px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-black text-sm bg-white"
                [(ngModel)]="estiloSeleccionado"
                (ngModelChange)="onFilterChange()"
              >
                <option value="">Todos los estilos</option>
                @for (estilo of estilosDisponibles(); track estilo) {
                <option [value]="estilo">{{ estilo }}</option>
                }
              </select>
            </div>
          </div>
          }
        </div>
      </div>

      <!-- Contenido Principal -->
      <div class="flex-1 overflow-auto">
        <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
          @if (vista() === 'ofertas') {
          <app-ofertas-activas></app-ofertas-activas>
          } @else if (loading()) {
          <div class="flex items-center justify-center py-24">
            <div
              class="h-12 w-12 border-4 border-gray-300 border-t-primary rounded-full animate-spin"
            ></div>
          </div>
          } @else if (inventarioFiltrado().length === 0) {
          <div class="text-center py-24">
            <div class="text-gray-400 text-6xl mb-4">📦</div>
            <p class="text-gray-500 text-lg">No se encontraron productos</p>
          </div>
          } @else {
          <!-- Tabla Desktop -->
          <div class="hidden md:block bg-white rounded-lg shadow-sm border border-gray-200">
            <table class="w-full">
              <thead class="bg-gray-50 border-b border-gray-200 sticky top-0 z-10">
                <tr>
                  <th
                    class="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wider w-16"
                  >
                    Foto
                  </th>
                  <th
                    class="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wider"
                  >
                    Nombre
                  </th>
                  <th
                    class="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wider"
                  >
                    Categoría
                  </th>
                  <th
                    class="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wider"
                  >
                    Marca
                  </th>
                  <th
                    class="px-4 py-3 text-center text-xs font-semibold text-gray-500 uppercase tracking-wider"
                  >
                    Stock Total
                  </th>
                  <th
                    class="px-4 py-3 text-center text-xs font-semibold text-gray-500 uppercase tracking-wider"
                  >
                    Estado
                  </th>
                </tr>
              </thead>
              <tbody class="divide-y divide-gray-100">
                @for (item of inventarioFiltrado(); track item.id_modelo) {
                <!-- Fila Principal -->
                <tr
                  class="hover:bg-gray-50 cursor-pointer transition-colors"
                  (click)="toggleExpansion(item.id_modelo)"
                >
                  <td class="px-4 py-3">
                    @if (item.foto_portada) {
                    <div class="relative w-10 h-10 rounded overflow-hidden">
                      <div class="absolute inset-0 bg-gray-200 animate-pulse"></div>
                      <img
                        [src]="miniatura(item.foto_portada)"
                        [alt]="item.nombre_modelo"
                        loading="lazy"
                        class="relative w-10 h-10 object-cover opacity-0 transition-opacity duration-500"
                        (load)="$event.target.classList.add('opacity-100')"
                      />
                    </div>
                    } @else {
                    <div
                      class="w-10 h-10 bg-gray-100 rounded flex items-center justify-center text-gray-400 text-xs"
                    >
                      Sin foto
                    </div>
                    }
                  </td>
                  <td class="px-4 py-3">
                    <div class="font-semibold text-gray-900 text-sm">{{ item.nombre_modelo }}</div>
                    @if (item.estilo) {
                    <div class="text-xs text-gray-500 mt-0.5">{{ item.estilo }}</div>
                    }
                    @if (item.codigos.length) {
                    <div class="flex flex-wrap gap-1 mt-1">
                      @for (codigo of item.codigos; track codigo) {
                      <span
                        class="px-1.5 py-0.5 text-[10px] font-mono rounded"
                        [class.bg-yellow-200]="coincideCodigo(codigo)"
                        [class.text-gray-900]="coincideCodigo(codigo)"
                        [class.bg-gray-100]="!coincideCodigo(codigo)"
                        [class.text-gray-500]="!coincideCodigo(codigo)"
                        >{{ codigo }}</span
                      >
                      }
                    </div>
                    }
                  </td>
                  <td class="px-4 py-3 text-sm text-gray-700">
                    {{ item.categoria }}
                  </td>
                  <td class="px-4 py-3 text-sm text-gray-700">
                    {{ item.marca }}
                  </td>
                  <td class="px-4 py-3 text-center">
                    <span class="text-base font-bold text-gray-900">{{
                      item.total_stock_global
                    }}</span>
                  </td>
                  <td class="px-4 py-3 text-center">
                    <span
                      class="inline-block px-2 py-0.5 text-xs font-semibold rounded-full"
                      [class.bg-green-100]="item.total_stock_global >= 20"
                      [class.text-green-800]="item.total_stock_global >= 20"
                      [class.bg-red-100]="item.total_stock_global < 10"
                      [class.text-red-800]="item.total_stock_global < 10"
                      [class.bg-orange-100]="
                        item.total_stock_global >= 10 && item.total_stock_global < 20
                      "
                      [class.text-orange-800]="
                        item.total_stock_global >= 10 && item.total_stock_global < 20
                      "
                    >
                      @if (item.total_stock_global >= 20) { Stock Alto } @else if
                      (item.total_stock_global < 10) { Stock Bajo } @else { Stock Medio }
                    </span>
                  </td>
                </tr>
                <!-- Fila Expandida (Matriz) -->
                @if (isExpanded(item.id_modelo)) {
                <tr>
                  <td colspan="6" class="p-0">
                    <app-inventario-matriz [idModelo]="item.id_modelo"></app-inventario-matriz>
                  </td>
                </tr>
                } }
              </tbody>
            </table>
          </div>

          <!-- Cards Mobile -->
          <div class="md:hidden space-y-4">
            @for (item of inventarioFiltrado(); track item.id_modelo) {
            <div class="bg-white rounded-lg shadow-sm border border-gray-200 overflow-hidden">
              <!-- Card Header (Clickeable) -->
              <div class="p-4" (click)="toggleExpansion(item.id_modelo)">
                <div class="flex gap-4">
                  @if (item.foto_portada) {
                  <div class="relative w-20 h-20 rounded overflow-hidden flex-shrink-0">
                    <div class="absolute inset-0 bg-gray-200 animate-pulse"></div>
                    <img
                      [src]="miniatura(item.foto_portada)"
                      [alt]="item.nombre_modelo"
                      loading="lazy"
                      class="relative w-20 h-20 object-cover opacity-0 transition-opacity duration-500"
                      (load)="$event.target.classList.add('opacity-100')"
                    />
                  </div>
                  } @else {
                  <div
                    class="w-20 h-20 bg-gray-100 rounded flex items-center justify-center text-gray-400 text-xs flex-shrink-0"
                  >
                    Sin foto
                  </div>
                  }
                  <div class="flex-1 min-w-0">
                    <h3 class="font-semibold text-gray-900 truncate">{{ item.nombre_modelo }}</h3>
                    <p class="text-xs text-gray-500 mt-1">{{ item.categoria }}</p>
                    <p class="text-xs text-gray-500">{{ item.marca }}</p>
                    @if (item.estilo) {
                    <p class="text-xs text-gray-500">{{ item.estilo }}</p>
                    }
                    @if (item.codigos.length) {
                    <div class="flex flex-wrap gap-1 mt-1">
                      @for (codigo of item.codigos; track codigo) {
                      <span
                        class="px-1.5 py-0.5 text-[10px] font-mono rounded"
                        [class.bg-yellow-200]="coincideCodigo(codigo)"
                        [class.text-gray-900]="coincideCodigo(codigo)"
                        [class.bg-gray-100]="!coincideCodigo(codigo)"
                        [class.text-gray-500]="!coincideCodigo(codigo)"
                        >{{ codigo }}</span
                      >
                      }
                    </div>
                    }
                  </div>
                </div>
                <div class="flex justify-between items-center mt-4 pt-4 border-t border-gray-100">
                  <div>
                    <div class="text-xs text-gray-500 mb-1">Stock Total</div>
                    <div class="text-xl font-bold text-gray-900">{{ item.total_stock_global }}</div>
                  </div>
                  <span
                    class="inline-block px-3 py-1 text-xs font-semibold rounded-full"
                    [class.bg-green-100]="item.total_stock_global >= 20"
                    [class.text-green-800]="item.total_stock_global >= 20"
                    [class.bg-red-100]="item.total_stock_global < 10"
                    [class.text-red-800]="item.total_stock_global < 10"
                    [class.bg-orange-100]="
                      item.total_stock_global >= 10 && item.total_stock_global < 20
                    "
                    [class.text-orange-800]="
                      item.total_stock_global >= 10 && item.total_stock_global < 20
                    "
                  >
                    @if (item.total_stock_global >= 20) { Stock Alto } @else if
                    (item.total_stock_global < 10) { Stock Bajo } @else { Stock Medio }
                  </span>
                </div>
              </div>
              <!-- Card Expandido (Matriz) -->
              @if (isExpanded(item.id_modelo)) {
              <app-inventario-matriz [idModelo]="item.id_modelo"></app-inventario-matriz>
              }
            </div>
            }
          </div>
          }
        </div>
      </div>
    </div>
  `,
})
export class InventarioListComponent implements OnInit {
  private inventarioService = inject(InventarioService);
  private platformId = inject(PLATFORM_ID);
  private destroyRef = inject(DestroyRef);

  // Signals
  inventario = signal<InventarioItem[]>([]);
  loading = signal<boolean>(true);
  searchTerm = signal<string>('');
  categoriaSeleccionada = signal<CategoriaFiltro>('Todas');
  marcaSeleccionada = signal<string>('');
  estiloSeleccionado = signal<string>('');
  expandedIds = signal<Set<number>>(new Set());
  vista = signal<'inventario' | 'ofertas'>('inventario');

  // Computed
  categoriasDisponibles = computed(() => {
    const cats = this.inventario()
      .map((i) => i.categoria)
      .filter((c) => !!c);
    const uniqueCats = Array.from(new Set(cats)).sort();
    return ['Todas', ...uniqueCats];
  });

  marcasDisponibles = computed(() => {
    const marcas = this.inventario().map((i) => i.marca);
    return Array.from(new Set(marcas)).sort();
  });

  estilosDisponibles = computed(() => {
    const estilos = this.inventario()
      .map((i) => i.estilo)
      .filter((c): c is string => !!c);
    return Array.from(new Set(estilos)).sort();
  });

  /** Texto de búsqueda normalizado (sin tildes, espacios ni guiones), como en Catálogo. */
  private busqueda = computed(() => normalizar(this.searchTerm().trim()));

  inventarioFiltrado = computed(() => {
    let items = this.inventario();

    // Búsqueda por nombre o por código de color. Igual que en Catálogo, cuando hay texto
    // la búsqueda es global: los filtros de categoría/marca/estilo no ocultan resultados.
    const search = this.busqueda();
    if (search) {
      return items.filter(
        (i) =>
          normalizar(i.nombre_modelo).includes(search) ||
          i.codigos.some((codigo) => normalizar(codigo).includes(search)),
      );
    }

    // Filtro de categoría
    const cat = this.categoriaSeleccionada();
    if (cat !== 'Todas') {
      items = items.filter((i) => i.categoria === cat);
    }

    // Filtro de marca
    const marca = this.marcaSeleccionada();
    if (marca) {
      items = items.filter((i) => i.marca === marca);
    }

    // Filtro de estilo
    const estilo = this.estiloSeleccionado();
    if (estilo) {
      items = items.filter((i) => i.estilo === estilo);
    }

    return items;
  });

  ngOnInit(): void {
    this.loadInventario();
  }

  private loadInventario(): void {
    if (!isPlatformBrowser(this.platformId)) return;

    this.loading.set(true);
    // Puede emitir dos veces: primero el caché (instantáneo) y luego el listado actualizado.
    this.inventarioService
      .getInventario()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (items) => {
          this.inventario.set(items);
          this.loading.set(false);
        },
        error: (err) => {
          console.error('Error cargando inventario:', err);
          this.loading.set(false);
        },
      });
  }

  /** Resalta el código que coincide con lo buscado. */
  coincideCodigo(codigo: string): boolean {
    const search = this.busqueda();
    return !!search && normalizar(codigo).includes(search);
  }

  /** Enter en el buscador: abre la matriz del primer resultado (útil al buscar un código). */
  abrirPrimerResultado(): void {
    const primero = this.inventarioFiltrado()[0];
    if (primero && !this.isExpanded(primero.id_modelo)) {
      this.toggleExpansion(primero.id_modelo);
    }
  }

  /** Miniatura liviana de Cloudinary (la foto original pesa mucho para una fila de 40px). */
  miniatura(url: string): string {
    const marcador = '/image/upload/';
    const i = url.indexOf(marcador);
    if (!url.includes('res.cloudinary.com') || i < 0) return url;
    const inicio = i + marcador.length;
    const resto = url.slice(inicio);
    if (/^(?:f_|q_|w_|c_)/i.test(resto)) return url;
    return `${url.slice(0, inicio)}f_auto,q_auto,w_160,h_160,c_fill/${resto}`;
  }

  clearSearch(): void {
    this.searchTerm.set('');
  }

  selectCategoria(cat: CategoriaFiltro): void {
    this.categoriaSeleccionada.set(cat);
  }

  onFilterChange(): void {
    // Trigger computed recalculation (already handled by signal updates)
  }

  toggleExpansion(idModelo: number): void {
    const expanded = new Set(this.expandedIds());
    if (expanded.has(idModelo)) {
      expanded.delete(idModelo);
    } else {
      expanded.add(idModelo);
    }
    this.expandedIds.set(expanded);
  }

  isExpanded(idModelo: number): boolean {
    return this.expandedIds().has(idModelo);
  }
}
