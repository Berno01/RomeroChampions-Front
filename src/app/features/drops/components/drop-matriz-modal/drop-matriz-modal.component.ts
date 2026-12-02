import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  PLATFORM_ID,
  computed,
  effect,
  inject,
  input,
  output,
  signal,
  untracked,
} from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import {
  ColorDropDetalle,
  DropCartItem,
  ModeloDetalleDrop,
} from '../../../../core/models/drops.models';
import { DropsService } from '../../../../core/services/drops.service';
import { SessionService } from '../../../../core/services/session.service';
import { ToastService } from '../../../../core/services/toast.service';
import { CatalogoAdminService } from '../../../catalogo/services/catalogo-admin.service';
import {
  OpcionesCatalogoDTO,
  TallaImpactoDTO,
} from '../../../catalogo/models/catalogo-admin.models';
import { UndoHandle } from '../../../../core/services/toast.service';
import { NuevoModeloModalComponent } from '../../../catalogo/components/nuevo-modelo-modal/nuevo-modelo-modal.component';
import { DropsStoreService } from '../../services/drops-store.service';
import { sortByTalla } from '../../utils/talla-sort.util';

interface ColumnaTalla {
  idTalla: number;
  nombreTalla: string;
}

/** Clave estable de una celda: sobrevive a recargas del detalle (idVariante puede aparecer después). */
const celdaKey = (nombreColor: string, idTalla: number) => `${nombreColor}|${idTalla}`;

@Component({
  selector: 'app-drop-matriz-modal',
  imports: [NuevoModeloModalComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div
      class="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-0 md:p-4"
      (click)="intentarCerrar()"
    >
      <div
        class="relative w-full h-full md:h-auto md:max-h-[90vh] md:max-w-5xl bg-white shadow-2xl flex flex-col"
        (click)="$event.stopPropagation()"
        (keydown)="onKeydownGlobal($event)"
      >
        <!-- Header -->
        <div class="flex items-start gap-4 p-4 md:p-6 border-b border-gray-100">
          @if (detalle(); as d) {
            <img
              [src]="fotoPortada()"
              [alt]="d.nombreModelo"
              class="w-14 h-16 md:w-16 md:h-20 object-cover bg-gray-100 flex-shrink-0"
              onerror="this.onerror=null; this.src='/assets/images/placeholder-product.svg'"
            />
            <div class="flex-1 min-w-0 space-y-1">
              <p class="text-[10px] md:text-xs uppercase tracking-[0.2em] text-gray-400">
                {{ d.nombreMarca }} / {{ d.nombreCategoria }}
              </p>
              <h2 class="font-serif text-xl md:text-2xl text-gray-900 truncate">
                {{ d.nombreModelo }}
              </h2>
              <p class="text-[10px] md:text-xs tracking-wider text-gray-500">
                SUCURSAL: <span class="font-semibold text-gray-900">{{ sucursalNombre() }}</span>
              </p>
            </div>
            <button
              type="button"
              class="hidden sm:inline-flex items-center gap-1.5 px-3 py-2 border border-gray-300 text-[10px] md:text-xs font-semibold tracking-[0.15em] text-gray-700 hover:border-black hover:text-black"
              (click)="abrirEditarModelo()"
            >
              ✎ EDITAR MODELO
            </button>
          } @else {
            <div class="flex-1 space-y-2">
              <div class="h-3 w-32 bg-gray-200 animate-pulse"></div>
              <div class="h-6 w-56 bg-gray-200 animate-pulse"></div>
            </div>
          }
          <button
            type="button"
            class="text-gray-400 hover:text-black text-3xl leading-none"
            (click)="intentarCerrar()"
            aria-label="Cerrar"
          >
            ×
          </button>
        </div>

        <!-- Cuerpo -->
        <div class="flex-1 min-h-0 overflow-auto p-4 md:p-6">
          @if (loading() && !detalle()) {
            <div class="space-y-3">
              @for (i of [1, 2, 3]; track i) {
                <div class="h-10 w-full bg-gray-100 animate-pulse"></div>
              }
            </div>
          } @else if (error()) {
            <div class="flex flex-col items-center justify-center py-12 gap-3 text-gray-500">
              <p class="text-sm text-center">
                No se pudo cargar el modelo.<br />
                <span class="text-xs text-gray-400">Si es nuevo, puede que aún no tenga tallas.</span>
              </p>
              <div class="flex items-center gap-4">
                <button type="button" class="text-xs underline hover:text-black" (click)="cargar(true)">
                  Reintentar
                </button>
                <button
                  type="button"
                  class="px-3 py-2 border border-gray-300 text-[10px] font-semibold tracking-[0.15em] text-gray-700 hover:border-black hover:text-black"
                  (click)="abrirEditarModelo()"
                >
                  ✎ EDITAR MODELO
                </button>
              </div>
            </div>
          } @else if (detalle(); as d) {
            @if (d.colores.length === 0) {
              <p class="text-sm text-gray-500 py-8 text-center">
                Este modelo no tiene colores con tallas. Usa "Editar modelo" para completarlo.
              </p>
            } @else {
              @if (showAddTalla()) {
              <div
                class="mb-4 border border-gray-200 bg-gray-50 p-3 md:p-4 text-left max-w-md"
              >
                <input
                  type="text"
                  class="w-full border-b border-gray-200 focus:border-black outline-none py-1 text-xs mb-2"
                  placeholder="Buscar talla..."
                  [value]="busquedaTalla()"
                  (input)="busquedaTalla.set(inputValue($event))"
                />
                <div class="max-h-40 overflow-y-auto flex flex-wrap gap-1.5 mb-3">
                  @if (!opciones()) {
                    <span class="text-xs text-gray-400">Cargando tallas...</span>
                  }
                  @for (t of tallasDisponibles(); track t.id) {
                    <button
                      type="button"
                      class="min-w-9 h-8 px-2 border text-xs font-medium"
                      [class.bg-black]="seleccionTallas().has(t.id)"
                      [class.text-white]="seleccionTallas().has(t.id)"
                      [class.border-black]="seleccionTallas().has(t.id)"
                      [class.border-gray-200]="!seleccionTallas().has(t.id)"
                      (click)="toggleSeleccionTalla(t.id)"
                    >
                      {{ t.nombre }}
                    </button>
                  } @empty {
                    @if (opciones()) {
                      <span class="text-xs text-gray-400">Sin tallas para agregar</span>
                    }
                  }
                </div>
                <div class="flex items-center gap-2 border-t border-gray-100 pt-2 mb-3">
                  <input
                    type="text"
                    class="flex-1 min-w-0 border-b border-gray-200 focus:border-black outline-none py-1 text-xs"
                    placeholder="Nueva talla (ej: 45)"
                    [value]="nuevaTalla()"
                    (input)="nuevaTalla.set(inputValue($event))"
                    (keydown.enter)="crearTalla(); $event.stopPropagation()"
                  />
                  <button
                    type="button"
                    class="text-[10px] font-semibold tracking-wider text-gray-700 hover:text-black disabled:text-gray-300"
                    [disabled]="!nuevaTalla().trim() || creandoTalla()"
                    (click)="crearTalla()"
                  >
                    CREAR
                  </button>
                </div>
                <button
                  type="button"
                  class="w-full py-2 bg-black text-white text-[10px] font-semibold tracking-[0.15em] disabled:bg-gray-300"
                  [disabled]="seleccionTallas().size === 0 || agregandoTallas()"
                  (click)="agregarTallas(seleccionArray())"
                >
                  {{ agregandoTallas() ? 'AGREGANDO...' : 'AGREGAR AL MODELO' }}
                </button>
              </div>
              }
              <table class="border-collapse text-sm">
                <thead>
                  <tr>
                    <th
                      class="sticky left-0 z-10 bg-white text-left pr-4 pb-2 text-[10px] md:text-xs font-semibold tracking-[0.2em] text-gray-500"
                    >
                      COLOR
                    </th>
                    @for (col of columnas(); track col.idTalla) {
                      <th class="group/col px-1 pb-2 text-center align-bottom">
                        <div class="relative text-xs md:text-sm font-semibold text-gray-900">
                          {{ col.nombreTalla }}
                          <button
                            type="button"
                            class="absolute -top-1 -right-0.5 h-4 w-4 leading-none rounded-full text-[11px] text-gray-400 hover:bg-red-600 hover:text-white opacity-100 md:opacity-0 md:group-hover/col:opacity-100 focus:opacity-100 transition-opacity"
                            [title]="tituloQuitar(col.idTalla)"
                            [attr.aria-label]="'Quitar talla ' + col.nombreTalla"
                            (click)="quitarTalla(col)"
                          >
                            ×
                          </button>
                        </div>
                        @if (tallasIncompletas().has(col.idTalla)) {
                          <button
                            type="button"
                            class="block mx-auto mt-0.5 text-[9px] leading-tight text-amber-700 underline hover:text-black"
                            title="Crear esta talla en todos los colores"
                            [disabled]="agregandoTallas()"
                            (click)="agregarTallas([col.idTalla])"
                          >
                            habilitar en todos
                          </button>
                        }
                      </th>
                    }
                    <th class="px-1 pb-2 align-bottom">
                        <button
                          type="button"
                          class="w-12 md:w-14 h-9 border border-dashed border-gray-400 text-[10px] font-semibold tracking-wider text-gray-500 hover:border-black hover:text-black"
                          (click)="toggleAddTalla()"
                        >
                          + TALLA
                        </button>
                    </th>
                    <th class="pl-3 pb-2 text-right text-[10px] md:text-xs font-semibold tracking-[0.2em] text-gray-500 align-bottom">
                      TOTAL
                    </th>
                  </tr>
                </thead>
                <tbody>
                  @for (color of d.colores; track color.nombreColor; let r = $index) {
                    <tr class="border-t border-gray-100">
                      <td class="sticky left-0 z-10 bg-white pr-4 py-1.5 whitespace-nowrap">
                        <div class="flex items-center gap-2">
                          <span
                            class="h-4 w-4 rounded-full border border-gray-200 flex-shrink-0"
                            [style.background-color]="color.codigoHex || '#000'"
                          ></span>
                          <span class="text-xs md:text-sm text-gray-800">{{ color.nombreColor }}</span>
                        </div>
                      </td>
                      @for (col of columnas(); track col.idTalla; let c = $index) {
                        <td class="px-1 py-1.5">
                          @if (existeVariante(color.nombreColor, col.idTalla)) {
                            <input
                              type="number"
                              min="0"
                              step="1"
                              inputmode="numeric"
                              class="w-12 md:w-14 h-9 border text-center text-sm font-semibold outline-none focus:border-black focus:ring-1 focus:ring-black [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none"
                              [class.border-gray-200]="!cantidad(color.nombreColor, col.idTalla)"
                              [class.border-gray-900]="!!cantidad(color.nombreColor, col.idTalla)"
                              [class.bg-gray-50]="!!cantidad(color.nombreColor, col.idTalla)"
                              [id]="'mz-' + r + '-' + c"
                              [value]="cantidad(color.nombreColor, col.idTalla) || ''"
                              placeholder="·"
                              (focus)="selectAll($event)"
                              (input)="onCantidadInput(color.nombreColor, col.idTalla, $event)"
                              (keydown)="onKeydownCelda($event, r, c)"
                            />
                          } @else {
                            <div
                              class="w-12 md:w-14 h-9 flex items-center justify-center text-gray-300 bg-gray-50"
                              title="Este color no tiene esta talla"
                            >
                              —
                            </div>
                          }
                        </td>
                      }
                      <td></td>
                      <td class="pl-3 py-1.5 text-right font-semibold text-gray-900">
                        {{ totalFila(color.nombreColor) }}
                      </td>
                    </tr>
                  }
                  <tr class="border-t border-gray-300">
                    <td class="sticky left-0 z-10 bg-white pr-4 pt-2 text-[10px] md:text-xs font-semibold tracking-[0.2em] text-gray-500">
                      TOTAL
                    </td>
                    @for (col of columnas(); track col.idTalla) {
                      <td class="px-1 pt-2 text-center text-xs font-semibold text-gray-700">
                        {{ totalColumna(col.idTalla) || '' }}
                      </td>
                    }
                    <td></td>
                    <td class="pl-3 pt-2 text-right text-base font-bold text-gray-900">
                      {{ totalGeneral() }}
                    </td>
                  </tr>
                </tbody>
              </table>
              <p class="mt-4 text-[10px] text-gray-400 tracking-wide hidden md:block">
                Flechas para moverte · Enter siguiente celda · Ctrl+Enter guardar · Esc cerrar
              </p>
            }
          }
        </div>

        <!-- Footer -->
        <div
          class="flex items-center justify-between gap-3 px-4 md:px-6 py-3 md:py-4 border-t border-gray-200"
        >
          <button
            type="button"
            class="sm:hidden text-[10px] font-semibold tracking-[0.15em] text-gray-600 hover:text-black"
            [disabled]="!detalle()"
            (click)="abrirEditarModelo()"
          >
            ✎ EDITAR
          </button>
          <span class="hidden sm:block text-xs text-gray-500">
            {{ totalGeneral() }} unidades
          </span>
          <div class="flex items-center gap-2 md:gap-4">
            <button
              type="button"
              class="text-xs md:text-sm font-medium tracking-[0.15em] text-gray-500 hover:text-black px-3 py-2"
              (click)="intentarCerrar()"
            >
              CANCELAR
            </button>
            <button
              type="button"
              class="px-4 md:px-6 py-2 md:py-3 bg-black text-white text-xs md:text-sm font-semibold tracking-[0.15em] hover:bg-gray-800 disabled:bg-gray-300 disabled:cursor-not-allowed"
              [disabled]="!puedeGuardar()"
              (click)="guardar()"
            >
              {{ yaEstabaEnDrop() ? 'ACTUALIZAR DROP' : 'GUARDAR EN DROP' }}
            </button>
          </div>
        </div>
      </div>
    </div>

    @if (showEditarModelo() && opciones()) {
      <app-nuevo-modelo-modal
        [opciones]="opciones()!"
        [modeloId]="idModelo()"
        (closed)="showEditarModelo.set(false)"
        (modeloGuardado)="onModeloEditado()"
        (opcionesUpdated)="cargarOpciones(true)"
      />
    }
  `,
})
export class DropMatrizModalComponent {
  idModelo = input.required<number>();
  closed = output<void>();

  private dropsService = inject(DropsService);
  private dropsStore = inject(DropsStoreService);
  private catalogoService = inject(CatalogoAdminService);
  private sessionService = inject(SessionService);
  private toast = inject(ToastService);
  private destroyRef = inject(DestroyRef);
  private platformId = inject(PLATFORM_ID);

  detalle = signal<ModeloDetalleDrop | null>(null);
  loading = signal(true);
  error = signal(false);
  /** cantidades por celda: clave `nombreColor|idTalla` */
  cantidades = signal<Record<string, number>>({});

  // "+ talla"
  showAddTalla = signal(false);
  opciones = signal<OpcionesCatalogoDTO | null>(null);
  busquedaTalla = signal('');
  seleccionTallas = signal<Set<number>>(new Set());
  nuevaTalla = signal('');
  creandoTalla = signal(false);
  agregandoTallas = signal(false);

  showEditarModelo = signal(false);

  sucursalNombre = computed(() => this.sessionService.sucursalNombre());

  // ---------- Quitar tallas (con deshacer) ----------
  /** Impacto de quitar cada talla (stock, drops, ventas) */
  impactoTallas = signal<Map<number, TallaImpactoDTO>>(new Map());
  /** Tallas quitadas visualmente, esperando que venza el "deshacer" */
  tallasOcultas = signal<Set<number>>(new Set());
  private quitasPendientes = new Map<number, UndoHandle>();

  /** idVariante por celda */
  private variantePorCelda = computed(() => {
    const mapa = new Map<string, number>();
    const ocultas = this.tallasOcultas();
    for (const color of this.detalle()?.colores ?? []) {
      for (const t of color.tallas) {
        if (!ocultas.has(t.idTalla)) {
          mapa.set(celdaKey(color.nombreColor, t.idTalla), t.idVariante);
        }
      }
    }
    return mapa;
  });

  columnas = computed<ColumnaTalla[]>(() => {
    const unicas = new Map<number, ColumnaTalla>();
    const ocultas = this.tallasOcultas();
    for (const color of this.detalle()?.colores ?? []) {
      for (const t of color.tallas) {
        if (!ocultas.has(t.idTalla) && !unicas.has(t.idTalla)) {
          unicas.set(t.idTalla, { idTalla: t.idTalla, nombreTalla: t.nombreTalla });
        }
      }
    }
    return sortByTalla([...unicas.values()], (c) => c.nombreTalla);
  });

  /** Tallas que no están en todos los colores (datos antiguos) */
  tallasIncompletas = computed(() => {
    const colores = this.detalle()?.colores ?? [];
    const incompletas = new Set<number>();
    for (const col of this.columnas()) {
      if (colores.some((c) => !c.tallas.some((t) => t.idTalla === col.idTalla))) {
        incompletas.add(col.idTalla);
      }
    }
    return incompletas;
  });

  tallasDisponibles = computed(() => {
    const enModelo = new Set(this.columnas().map((c) => c.idTalla));
    const q = this.busquedaTalla().trim().toLowerCase();
    const tallas = (this.opciones()?.tallas ?? []).filter(
      (t) => !enModelo.has(t.id) && (!q || t.nombre.toLowerCase().includes(q)),
    );
    return sortByTalla(tallas, (t) => t.nombre);
  });

  seleccionArray = computed(() => [...this.seleccionTallas()]);

  totalGeneral = computed(() => {
    const vigentes = this.variantePorCelda();
    return Object.entries(this.cantidades()).reduce(
      (sum, [k, v]) => (vigentes.has(k) ? sum + v : sum),
      0,
    );
  });

  yaEstabaEnDrop = computed(() =>
    this.dropsStore.cartItems().some((i) => i.idModelo === this.idModelo()),
  );

  puedeGuardar = computed(
    () => !!this.detalle() && (this.totalGeneral() > 0 || this.yaEstabaEnDrop()),
  );

  fotoPortada = computed(() => {
    const color = this.detalle()?.colores.find((c) => c.fotoUrl?.trim());
    return this.resolveFoto(color?.fotoUrl ?? '');
  });

  private cantidadesInicializadas = false;
  private cantidadesIniciales = signal<Record<string, number>>({});

  hayCambios = computed(() => {
    const a = this.cantidades();
    const b = this.cantidadesIniciales();
    const keys = new Set([...Object.keys(a), ...Object.keys(b)]);
    for (const k of keys) {
      if ((a[k] ?? 0) !== (b[k] ?? 0)) return true;
    }
    return false;
  });

  constructor() {
    effect(() => {
      const id = this.idModelo();
      untracked(() => {
        this.cantidadesInicializadas = false;
        this.detalle.set(null);
        this.cantidades.set({});
        this.cantidadesIniciales.set({});
        this.cargar(false, id);
      });
    });
    // Al cerrar la matriz, confirmar ya las tallas quitadas que seguían en "deshacer"
    this.destroyRef.onDestroy(() => this.confirmarQuitasPendientes());
  }

  cargar(forzar = false, id = this.idModelo()): void {
    if (!isPlatformBrowser(this.platformId)) return;
    this.loading.set(true);
    this.error.set(false);
    this.dropsService
      .getDetalleModelo(id, forzar)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (d) => {
          this.detalle.set(d);
          if (!this.cantidadesInicializadas) {
            const iniciales = this.cantidadesDesdeDrop(d);
            this.cantidades.set(iniciales);
            this.cantidadesIniciales.set(iniciales);
            this.cantidadesInicializadas = true;
          }
          this.loading.set(false);
          this.cargarImpacto(id);
        },
        error: (err) => {
          console.error('Error cargando detalle del modelo:', err);
          this.error.set(true);
          this.loading.set(false);
        },
      });
  }

  private cargarImpacto(id = this.idModelo(), luego?: () => void): void {
    this.catalogoService
      .getImpactoTallas(id)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (lista) => {
          this.impactoTallas.set(new Map(lista.map((i) => [i.idTalla, i])));
          luego?.();
        },
        error: (err) => console.error('Error cargando impacto de tallas:', err),
      });
  }

  tituloQuitar(idTalla: number): string {
    const i = this.impactoTallas().get(idTalla);
    if (!i) return 'Quitar talla del modelo';
    return i.eliminable ? 'Quitar talla del modelo' : (i.motivo ?? 'No se puede quitar');
  }

  /** Click en la × de una talla */
  quitarTalla(col: ColumnaTalla): void {
    const impacto = this.impactoTallas().get(col.idTalla);
    if (!impacto) {
      // Aún no llegó el impacto: pedirlo y reintentar
      this.cargarImpacto(this.idModelo(), () => {
        if (this.impactoTallas().has(col.idTalla)) this.quitarTalla(col);
      });
      return;
    }
    if (!impacto.eliminable) {
      this.toast.warning(impacto.motivo ?? `La talla ${col.nombreTalla} no se puede quitar.`, 7000);
      return;
    }
    if (this.columnas().length <= 1) {
      this.toast.warning('El modelo debe conservar al menos una talla.', 5000);
      return;
    }

    const unidades = this.totalColumna(col.idTalla);
    const colores = impacto.variantes;
    const mensaje =
      `Se quitará la talla ${col.nombreTalla} de ${colores} ${colores === 1 ? 'color' : 'colores'} del modelo` +
      (unidades > 0 ? ` y se descartan ${unidades} ${unidades === 1 ? 'unidad cargada' : 'unidades cargadas'}.` : '.');

    this.tallasOcultas.update((s) => new Set(s).add(col.idTalla));
    const handle = this.toast.showUndo(mensaje, {
      duration: 6000,
      onUndo: () => {
        this.quitasPendientes.delete(col.idTalla);
        this.mostrarTalla(col.idTalla);
      },
      onCommit: () => {
        this.quitasPendientes.delete(col.idTalla);
        this.ejecutarQuitarTalla(col);
      },
    });
    this.quitasPendientes.set(col.idTalla, handle);
  }

  private mostrarTalla(idTalla: number): void {
    this.tallasOcultas.update((s) => {
      const next = new Set(s);
      next.delete(idTalla);
      return next;
    });
  }

  /** Borra de verdad (vencido el deshacer). Sin takeUntilDestroyed: debe completarse aunque se cierre la matriz. */
  private ejecutarQuitarTalla(col: ColumnaTalla): void {
    const idModelo = this.idModelo();
    const variantes = (this.detalle()?.colores ?? [])
      .flatMap((c) => c.tallas)
      .filter((t) => t.idTalla === col.idTalla)
      .map((t) => t.idVariante);

    this.catalogoService.eliminarTallaDeModelo(idModelo, col.idTalla).subscribe({
      next: () => {
        this.dropsStore.removeVariantes(variantes);
        this.dropsService.invalidarDetalleModelo(idModelo);
        this.cantidades.update((prev) => {
          const next = { ...prev };
          for (const k of Object.keys(next)) {
            if (k.endsWith(`|${col.idTalla}`)) delete next[k];
          }
          return next;
        });
        this.impactoTallas.update((m) => {
          const next = new Map(m);
          next.delete(col.idTalla);
          return next;
        });
        this.toast.success(`Talla ${col.nombreTalla} quitada del modelo`);
        if (this.detalle()?.idModelo === idModelo) {
          this.recargarSinMostrar(idModelo, col.idTalla);
        }
      },
      error: (err) => {
        console.error('Error quitando talla:', err);
        this.mostrarTalla(col.idTalla);
        this.toast.error(err?.error?.mensaje ?? `No se pudo quitar la talla ${col.nombreTalla}`, 7000);
      },
    });
  }

  /** Recarga el detalle y saca la talla de "ocultas" cuando ya no viene del backend */
  private recargarSinMostrar(idModelo: number, idTalla: number): void {
    this.dropsService.getDetalleModelo(idModelo, true).subscribe({
      next: (d) => {
        this.detalle.set(d);
        this.mostrarTalla(idTalla);
      },
      error: () => {
        /* la talla queda oculta; el borrado ya se hizo */
      },
    });
  }

  private confirmarQuitasPendientes(): void {
    for (const handle of [...this.quitasPendientes.values()]) {
      handle.flush();
    }
  }

  /** Precarga lo que ya está en el drop para este modelo */
  private cantidadesDesdeDrop(d: ModeloDetalleDrop): Record<string, number> {
    const porVariante = new Map<number, number>();
    for (const item of this.dropsStore.cartItems()) {
      if (item.idModelo === d.idModelo) {
        porVariante.set(item.idVariante, (porVariante.get(item.idVariante) ?? 0) + item.cantidad);
      }
    }
    const result: Record<string, number> = {};
    for (const color of d.colores) {
      for (const t of color.tallas) {
        const cant = porVariante.get(t.idVariante);
        if (cant) result[celdaKey(color.nombreColor, t.idTalla)] = cant;
      }
    }
    return result;
  }

  // ---------- Celdas ----------

  existeVariante(nombreColor: string, idTalla: number): boolean {
    return this.variantePorCelda().has(celdaKey(nombreColor, idTalla));
  }

  cantidad(nombreColor: string, idTalla: number): number {
    return this.cantidades()[celdaKey(nombreColor, idTalla)] ?? 0;
  }

  totalFila(nombreColor: string): number {
    return this.columnas().reduce(
      (s, col) =>
        this.existeVariante(nombreColor, col.idTalla) ? s + this.cantidad(nombreColor, col.idTalla) : s,
      0,
    );
  }

  totalColumna(idTalla: number): number {
    return (this.detalle()?.colores ?? []).reduce(
      (s, c) => (this.existeVariante(c.nombreColor, idTalla) ? s + this.cantidad(c.nombreColor, idTalla) : s),
      0,
    );
  }

  onCantidadInput(nombreColor: string, idTalla: number, event: Event): void {
    const raw = (event.target as HTMLInputElement).value;
    const n = Math.max(0, Math.floor(Number(raw) || 0));
    const key = celdaKey(nombreColor, idTalla);
    this.cantidades.update((prev) => {
      const next = { ...prev };
      if (n > 0) next[key] = n;
      else delete next[key];
      return next;
    });
  }

  selectAll(event: Event): void {
    (event.target as HTMLInputElement).select();
  }

  inputValue(event: Event): string {
    return (event.target as HTMLInputElement).value;
  }

  // ---------- Teclado ----------

  onKeydownCelda(event: KeyboardEvent, r: number, c: number): void {
    if (event.ctrlKey || event.metaKey) return; // lo maneja onKeydownGlobal
    const filas = this.detalle()?.colores.length ?? 0;
    const cols = this.columnas().length;
    let dr = 0;
    let dc = 0;
    switch (event.key) {
      case 'ArrowUp':
        dr = -1;
        break;
      case 'ArrowDown':
        dr = 1;
        break;
      case 'ArrowLeft':
        dc = -1;
        break;
      case 'ArrowRight':
      case 'Enter':
        dc = 1;
        break;
      default:
        return;
    }
    event.preventDefault();
    const wrap = event.key === 'Enter';
    let nr = r;
    let nc = c;
    for (let i = 0; i < filas * cols; i++) {
      nr += dr;
      nc += dc;
      if (wrap && nc >= cols) {
        nc = 0;
        nr += 1;
      }
      if (nr < 0 || nr >= filas || nc < 0 || nc >= cols) return;
      const el = document.getElementById(`mz-${nr}-${nc}`) as HTMLInputElement | null;
      if (el) {
        el.focus();
        return;
      }
    }
  }

  onKeydownGlobal(event: KeyboardEvent): void {
    if (event.key === 'Escape') {
      event.preventDefault();
      if (this.showAddTalla()) this.showAddTalla.set(false);
      else this.intentarCerrar();
    } else if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) {
      event.preventDefault();
      if (this.puedeGuardar()) this.guardar();
    }
  }

  // ---------- Agregar tallas ----------

  toggleAddTalla(): void {
    const abrir = !this.showAddTalla();
    this.showAddTalla.set(abrir);
    if (abrir) {
      this.seleccionTallas.set(new Set());
      this.busquedaTalla.set('');
      this.nuevaTalla.set('');
      this.cargarOpciones();
    }
  }

  cargarOpciones(forzar = false): void {
    if (this.opciones() && !forzar) return;
    this.catalogoService
      .getOpciones()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (o) => this.opciones.set(o),
        error: (err) => {
          console.error('Error cargando opciones del catálogo:', err);
          this.toast.error('No se pudieron cargar las tallas');
        },
      });
  }

  toggleSeleccionTalla(id: number): void {
    this.seleccionTallas.update((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  crearTalla(): void {
    const nombre = this.nuevaTalla().trim();
    if (!nombre || this.creandoTalla()) return;
    const existente = this.opciones()?.tallas.find(
      (t) => t.nombre.toLowerCase() === nombre.toLowerCase(),
    );
    if (existente) {
      this.seleccionTallas.update((prev) => new Set(prev).add(existente.id));
      this.nuevaTalla.set('');
      return;
    }
    this.creandoTalla.set(true);
    this.catalogoService.createTalla(nombre).subscribe({
      next: (talla) => {
        this.opciones.update((o) => (o ? { ...o, tallas: [...o.tallas, talla] } : o));
        this.seleccionTallas.update((prev) => new Set(prev).add(talla.id));
        this.nuevaTalla.set('');
        this.creandoTalla.set(false);
        this.toast.success(`Talla "${talla.nombre}" creada`);
      },
      error: (err) => {
        console.error('Error creando talla:', err);
        this.creandoTalla.set(false);
        this.toast.error('No se pudo crear la talla');
      },
    });
  }

  agregarTallas(idsTallas: number[]): void {
    if (idsTallas.length === 0 || this.agregandoTallas()) return;
    this.agregandoTallas.set(true);
    this.dropsService.agregarTallasAModelo(this.idModelo(), idsTallas).subscribe({
      next: () => {
        this.agregandoTallas.set(false);
        this.showAddTalla.set(false);
        this.toast.success(idsTallas.length === 1 ? 'Talla agregada al modelo' : 'Tallas agregadas al modelo');
        this.cargar(true);
      },
      error: (err) => {
        console.error('Error agregando tallas al modelo:', err);
        this.agregandoTallas.set(false);
        this.toast.error('No se pudieron agregar las tallas');
      },
    });
  }

  // ---------- Editar modelo ----------

  abrirEditarModelo(): void {
    this.cargarOpciones();
    this.showEditarModelo.set(true);
  }

  onModeloEditado(): void {
    this.dropsService.invalidarCacheCatalogo();
    this.dropsStore.notificarCatalogoCambiado();
    this.cargar(true);
  }

  // ---------- Guardar / cerrar ----------

  guardar(): void {
    const d = this.detalle();
    if (!d || !this.puedeGuardar()) return;
    const items: DropCartItem[] = [];
    for (const color of d.colores) {
      const visibles = color.tallas.filter((x) => !this.tallasOcultas().has(x.idTalla));
      for (const t of sortByTalla(visibles, (x) => x.nombreTalla)) {
        const cant = this.cantidad(color.nombreColor, t.idTalla);
        if (cant > 0) items.push(this.toCartItem(d, color, t.idVariante, t.nombreTalla, cant));
      }
    }
    this.dropsStore.setItemsForModelo(d.idModelo, items);
    this.cerrar();
  }

  private toCartItem(
    d: ModeloDetalleDrop,
    color: ColorDropDetalle,
    idVariante: number,
    nombreTalla: string,
    cantidad: number,
  ): DropCartItem {
    return {
      idVariante,
      idModelo: d.idModelo,
      nombreModelo: d.nombreModelo,
      nombreMarca: d.nombreMarca,
      nombreColor: color.nombreColor,
      nombreTalla,
      fotoUrl: color.fotoUrl,
      cantidad,
    };
  }

  /** Cerrar sin guardar: pide confirmación si hay cantidades escritas sin guardar */
  intentarCerrar(): void {
    if (this.hayCambios() && !confirm('Hay cantidades sin guardar en el drop. ¿Descartarlas?')) {
      return;
    }
    this.cerrar();
  }

  cerrar(): void {
    this.closed.emit();
  }

  private resolveFoto(fotoUrl: string): string {
    if (!fotoUrl.trim()) return '/assets/images/placeholder-product.svg';
    if (/^https?:\/\//i.test(fotoUrl)) return fotoUrl;
    return `/assets/images/${fotoUrl.replace(/^\/+/, '')}`;
  }
}
