import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  signal,
  PLATFORM_ID,
} from '@angular/core';
import { CommonModule, isPlatformBrowser } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { DropsStoreService } from '../../services/drops-store.service';
import { DropsService } from '../../../../core/services/drops.service';
import { SessionService } from '../../../../core/services/session.service';
import { ToastService } from '../../../../core/services/toast.service';
import { take } from 'rxjs/operators';
import { sortByTalla } from '../../utils/talla-sort.util';

interface ColorGrupo {
  nombreColor: string;
  tallas: { nombreTalla: string; cantidad: number }[];
}

interface GrupoModelo {
  idModelo: number;
  nombreModelo: string;
  nombreMarca: string;
  fotoUrl: string;
  total: number;
  colores: ColorGrupo[];
}

@Component({
  selector: 'app-drop-summary',
  standalone: true,
  imports: [CommonModule, FormsModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="lg:h-full lg:flex lg:flex-col lg:overflow-hidden bg-gray-50">
      <!-- Header (Solo visible en desktop) -->
      <div
        class="flex-shrink-0 hidden lg:flex px-3 md:px-6 py-3 md:py-4 border-b border-gray-200 bg-white"
      >
        <div class="flex items-center justify-between w-full">
          <h2
            class="text-xs md:text-sm font-bold tracking-[0.15em] md:tracking-[0.2em] text-gray-900"
          >
            RESUMEN ({{ itemCount() }})
          </h2>
          @if (itemCount() > 0) {
          <button
            type="button"
            class="text-[10px] md:text-xs text-gray-400 hover:text-red-600 transition-colors uppercase tracking-wider"
            (click)="onClearCart()"
          >
            Vaciar
          </button>
          }
        </div>
      </div>

      <!-- Items List -->
      <div class="flex-1 min-h-0 lg:overflow-y-auto px-3 md:px-6 py-3 md:py-4">
        @if (itemCount() === 0) {
        <div class="flex flex-col items-center justify-center h-full text-gray-400">
          <svg
            class="w-12 md:w-16 h-12 md:h-16 mb-3 md:mb-4"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <path
              stroke-linecap="round"
              stroke-linejoin="round"
              stroke-width="1.5"
              d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4"
            ></path>
          </svg>
          <p class="text-xs md:text-sm tracking-wider">Sin items agregados</p>
        </div>
        } @else {
        <div class="space-y-3 md:space-y-4">
          @for (grupo of gruposPorModelo(); track grupo.idModelo) {
          <div
            class="group flex gap-2 md:gap-3 pb-3 md:pb-4 border-b border-gray-100 cursor-pointer"
            role="button"
            tabindex="0"
            title="Editar cantidades"
            (click)="dropsStore.openMatriz(grupo.idModelo)"
            (keydown.enter)="dropsStore.openMatriz(grupo.idModelo)"
          >
            <img
              [src]="resolveImageUrl(grupo.fotoUrl)"
              [alt]="grupo.nombreModelo"
              class="w-14 h-16 md:w-16 md:h-20 object-cover bg-gray-200 flex-shrink-0"
              onerror="this.onerror=null; this.src='/assets/images/placeholder-product.svg'"
            />
            <div class="flex-1 min-w-0 space-y-1.5">
              <div class="flex items-start justify-between gap-2">
                <div class="min-w-0">
                  <p class="text-[9px] md:text-[10px] uppercase tracking-wider text-gray-400 truncate">
                    {{ grupo.nombreMarca }}
                  </p>
                  <h4
                    class="text-[11px] md:text-xs font-semibold text-gray-900 truncate group-hover:underline underline-offset-2"
                  >
                    {{ grupo.nombreModelo }}
                  </h4>
                </div>
                <div class="flex items-center gap-2 flex-shrink-0">
                  <span class="text-xs md:text-sm font-bold text-gray-900">{{ grupo.total }}</span>
                  <button
                    type="button"
                    class="text-gray-300 hover:text-red-600 transition-colors"
                    title="Quitar modelo del drop"
                    aria-label="Quitar modelo del drop"
                    (click)="onRemoveModelo(grupo.idModelo, grupo.nombreModelo, $event)"
                  >
                    <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path
                        stroke-linecap="round"
                        stroke-linejoin="round"
                        stroke-width="2"
                        d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"
                      ></path>
                    </svg>
                  </button>
                </div>
              </div>
              @for (color of grupo.colores; track color.nombreColor) {
              <div class="text-[10px] md:text-[11px] leading-snug">
                <span class="font-medium text-gray-700">{{ color.nombreColor }}:</span>
                <span class="text-gray-500">
                  @for (t of color.tallas; track t.nombreTalla; let last = $last) {
                    {{ t.nombreTalla }}<span class="text-gray-400">×</span>{{ t.cantidad }}@if (!last) {<span class="text-gray-300"> · </span>}
                  }
                </span>
              </div>
              }
            </div>
          </div>
          }
        </div>
        }
      </div>

      <!-- Footer con Datos y Botón Guardar -->
      @if (itemCount() > 0) {
      <div
        class="flex-shrink-0 border-t border-gray-200 bg-white px-3 md:px-6 py-3 md:py-4 space-y-3 md:space-y-4"
      >
        <!-- Total de Items -->
        <div class="flex items-center justify-between text-xs md:text-sm">
          <span class="text-gray-600">Total Items</span>
          <span class="font-semibold text-gray-900">{{ itemCount() }}</span>
        </div>

        <!-- Sucursal -->
        <div class="space-y-2">
          <label
            class="text-[10px] md:text-xs font-semibold tracking-[0.15em] md:tracking-[0.2em] text-gray-500"
            >SUCURSAL</label
          >
          @if (!isEditMode() && isAdmin()) {
          <select
            class="w-full px-3 py-2 border border-black text-xs md:text-sm font-medium text-gray-900 outline-none focus:ring-2 focus:ring-black"
            [ngModel]="sessionService.sucursalId()"
            (ngModelChange)="onBranchChange($event)"
          >
            <option [value]="1">Central</option>
            <option [value]="2">Secundaria</option>
          </select>
          } @else {
          <div
            class="px-3 py-2 border border-gray-300 text-xs md:text-sm font-medium text-gray-900 bg-gray-50"
          >
            {{ sessionService.sucursalNombre() }}
          </div>
          }
        </div>

        <!-- Botón Guardar -->
        <button
          type="button"
          class="w-full px-4 py-3 bg-primary text-white text-xs md:text-sm font-semibold tracking-[0.15em] md:tracking-[0.2em] hover:opacity-90 transition-colors disabled:bg-gray-300 disabled:cursor-not-allowed"
          [disabled]="saving()"
          (click)="onSaveDrop()"
        >
          {{
            saving() ? 'GUARDANDO...' : isEditMode() ? 'ACTUALIZAR RECEPCIÓN' : 'GUARDAR RECEPCIÓN'
          }}
        </button>
      </div>
      }
    </div>
  `,
})
export class DropSummaryComponent {
  protected dropsStore = inject(DropsStoreService);
  private dropsService = inject(DropsService);
  protected sessionService = inject(SessionService);
  private toastService = inject(ToastService);
  private router = inject(Router);
  private platformId = inject(PLATFORM_ID);

  // Signals
  saving = signal<boolean>(false);

  // Computed
  cartItems = computed(() => this.dropsStore.cartItems());
  itemCount = computed(() => this.dropsStore.itemCount());
  isEditMode = computed(() => this.dropsStore.isEditMode());
  editingDropId = computed(() => this.dropsStore.getEditingDropId());
  isAdmin = computed(() => this.sessionService.rol() === 'ADMIN');

  /** Items agrupados por modelo → color → talla (en orden de aparición) */
  gruposPorModelo = computed<GrupoModelo[]>(() => {
    const grupos = new Map<number, GrupoModelo & { _colores: Map<string, ColorGrupo> }>();
    for (const item of this.cartItems()) {
      let g = grupos.get(item.idModelo);
      if (!g) {
        g = {
          idModelo: item.idModelo,
          nombreModelo: item.nombreModelo,
          nombreMarca: item.nombreMarca,
          fotoUrl: item.fotoUrl,
          total: 0,
          colores: [],
          _colores: new Map(),
        };
        grupos.set(item.idModelo, g);
      }
      g.total += item.cantidad;
      let c = g._colores.get(item.nombreColor);
      if (!c) {
        c = { nombreColor: item.nombreColor, tallas: [] };
        g._colores.set(item.nombreColor, c);
        g.colores.push(c);
      }
      c.tallas.push({ nombreTalla: item.nombreTalla, cantidad: item.cantidad });
    }
    return [...grupos.values()].map(({ _colores, ...g }) => ({
      ...g,
      colores: g.colores.map((c) => ({
        ...c,
        tallas: sortByTalla(c.tallas, (t) => t.nombreTalla),
      })),
    }));
  });

  resolveImageUrl(fotoUrl: string): string {
    if (!fotoUrl?.trim()) {
      return '/assets/images/placeholder-product.svg';
    }

    if (/^https?:\/\//i.test(fotoUrl)) {
      return fotoUrl;
    }

    const sanitizedPath = fotoUrl.replace(/^\/+/, '');
    return `/assets/images/${sanitizedPath}`;
  }

  onBranchChange(id: string) {
    const branchId = Number(id);
    const branches: { [key: number]: string } = {
      1: 'Central',
      2: 'Secundaria',
    };
    this.sessionService.setSucursal(branchId, branches[branchId]);
  }

  onRemoveModelo(idModelo: number, nombreModelo: string, event: Event): void {
    event.stopPropagation();
    if (confirm(`¿Quitar "${nombreModelo}" del ingreso?`)) {
      this.dropsStore.removeModelo(idModelo);
    }
  }

  onClearCart(): void {
    if (confirm('¿Estás seguro de vaciar el ingreso actual?')) {
      this.dropsStore.clearCart();
    }
  }

  onSaveDrop(): void {
    if (!isPlatformBrowser(this.platformId)) return;
    if (this.itemCount() === 0) return;

    const idSucursal = this.sessionService.sucursalId();
    const items = this.cartItems();
    const editingId = this.editingDropId();

    const dropRequest = {
      idSucursal,
      detalles: items.map((item) => ({
        idVariante: item.idVariante,
        cantidad: item.cantidad,
        idModelo: item.idModelo, // Necesario para actualización
      })),
    };

    this.saving.set(true);

    if (editingId) {
      // Actualizar drop existente
      this.dropsService
        .updateDrop(editingId, dropRequest)
        .pipe(take(1))
        .subscribe({
          next: () => {
            this.toastService.show('success', 'Recepción actualizada exitosamente');
            this.dropsStore.clearCart();
            this.saving.set(false);
            this.router.navigate(['/drops']);
          },
          error: (err: any) => {
            console.error('Error actualizando recepción:', err);
            this.toastService.show(
              'error',
              err.error?.mensaje || 'Error al actualizar la recepción'
            );
            this.saving.set(false);
          },
        });
    } else {
      // Crear nuevo drop
      this.dropsService
        .createDrop(dropRequest)
        .pipe(take(1))
        .subscribe({
          next: (response) => {
            this.toastService.show(
              'success',
              response.mensaje || 'Recepción guardada exitosamente'
            );
            this.dropsStore.clearCart();
            this.saving.set(false);
            this.router.navigate(['/drops']);
          },
          error: (err: any) => {
            console.error('Error guardando recepción:', err);
            this.toastService.show('error', err.error?.mensaje || 'Error al guardar la recepción');
            this.saving.set(false);
          },
        });
    }
  }
}
