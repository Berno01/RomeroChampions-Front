import {
  Component,
  signal,
  computed,
  inject,
  output,
  input,
  effect,
  ChangeDetectionStrategy,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { CatalogoAdminService } from '../../services/catalogo-admin.service';
import { CloudinaryService } from '../../../../core/services/cloudinary.service';
import { ToastService } from '../../../../core/services/toast.service';
import { forkJoin, of } from 'rxjs';
import { map } from 'rxjs/operators';
import {
  OpcionesCatalogoDTO,
  MarcaDTO,
  CategoriaDTO,
  EstiloDTO,
  GeneroDTO,
  TallaDTO,
  TallaImpactoDTO,
  ColorDTO,
} from '../../models/catalogo-admin.models';
import {
  ColorDraftDTO,
  CreateModeloPayloadDTO,
  FormDraftState,
} from '../../models/create-modelo.models';

function isColorIncompleto(c: ColorDraftDTO): boolean {
  return (
    c.photos.length === 0 ||
    c.precio === null ||
    !(c.precio > 0) ||
    c.costoActual === null ||
    !(c.costoActual >= 0)
  );
}

function serializeDraft(d: FormDraftState): string {
  return JSON.stringify({
    nombreModelo: d.nombreModelo.trim(),
    idMarca: d.idMarca,
    idCategoria: d.idCategoria,
    idEstilo: d.idEstilo,
    idGenero: d.idGenero,
    idsTallasSelected: [...d.idsTallasSelected].sort((a, b) => a - b),
    colores: d.coloresDraft
      .filter((c) => c.isSelected)
      .sort((a, b) => a.idColor - b.idColor)
      .map((c) => ({
        idColor: c.idColor,
        codigo: (c.codigo || '').trim(),
        precio: c.precio,
        costoActual: c.costoActual,
        fotos: c.photos.map((p) => p.url),
        tieneArchivosNuevos: c.photos.some((p) => !!p.file),
      })),
  });
}

@Component({
  selector: 'app-nuevo-modelo-modal',
  standalone: true,
  imports: [CommonModule, FormsModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <!-- Backdrop con blur -->
    <div
      class="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm"
      (click)="onBackdropClick($event)"
    >
      <!-- Modal Container -->
      <div
        class="relative bg-white w-full h-[100dvh] md:w-[min(1200px,95vw)] md:h-[92vh] shadow-2xl flex flex-col overflow-hidden"
        (click)="$event.stopPropagation()"
      >
        <header class="flex-none flex items-center justify-between gap-4 px-6 py-4 border-b">
          <h1
            class="text-xl md:text-2xl font-serif"
            style="font-family: 'Playfair Display', serif"
          >
            {{ modeloId() !== null ? 'EDITAR MODELO' : 'NUEVO MODELO' }}
          </h1>
          <!-- Botón Cerrar (X) -->
          <button
            class="text-gray-400 hover:text-black transition-colors bg-white rounded-full p-1"
            (click)="onClose()"
          >
            <svg class="w-5 h-5 md:w-6 md:h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path
                stroke-linecap="round"
                stroke-linejoin="round"
                stroke-width="2"
                d="M6 18L18 6M6 6l12 12"
              ></path>
            </svg>
          </button>
        </header>

        @if (loading()) {
          <div class="flex-1 min-h-0 flex flex-col items-center justify-center bg-white z-20">
            <div
              class="h-12 w-12 border-4 border-gray-200 border-t-primary rounded-full animate-spin mb-4"
            ></div>
            <p class="text-gray-500 font-medium tracking-wider text-sm">CARGANDO MODELO...</p>
          </div>
        } @else {
          <div class="flex-1 min-h-0 flex flex-col md:flex-row overflow-y-auto md:overflow-hidden">
            <!-- Columna de medios -->
            <div class="w-full md:w-[38%] lg:w-[34%] flex-shrink-0 md:min-h-0 bg-gray-50 p-4 md:p-6 md:overflow-y-auto">
              <div class="flex flex-col justify-start items-center gap-3">
                <!-- Miniaturas de Colores (Navegación entre fotos) -->
                <div class="flex gap-2 overflow-x-auto p-2 pb-1 w-full flex-shrink-0">
                  @for (colorDraft of formDraft().coloresDraft; track colorDraft.idColor) {
                    <button
                      class="relative w-12 h-12 flex-shrink-0 rounded border-2 transition-all duration-300 ease-out"
                      [class.border-black]="formDraft().activeColorIdForUpload === colorDraft.idColor"
                      [class.border-gray-200]="
                        formDraft().activeColorIdForUpload !== colorDraft.idColor
                      "
                      [class.scale-125]="formDraft().activeColorIdForUpload === colorDraft.idColor"
                      [class.shadow-xl]="formDraft().activeColorIdForUpload === colorDraft.idColor"
                      [class.ring-4]="formDraft().activeColorIdForUpload === colorDraft.idColor"
                      [class.ring-black/20]="
                        formDraft().activeColorIdForUpload === colorDraft.idColor
                      "
                      [class.z-10]="formDraft().activeColorIdForUpload === colorDraft.idColor"
                      (click)="setActiveColorForUpload(colorDraft.idColor)"
                      [title]="
                        colorDraft.nombreColor +
                        (hasPhotos(colorDraft) ? ' - Fotos cargadas' : ' - Sin fotos')
                      "
                    >
                      @if (getColorCoverUrl(colorDraft)) {
                        <img
                          [src]="getColorCoverUrl(colorDraft)!"
                          alt="Preview"
                          class="w-full h-full object-cover"
                        />
                        <!-- Badge checkmark en fotos existentes -->
                        <div
                          class="absolute -top-1 -right-1 bg-green-500 text-white rounded-full w-5 h-5 flex items-center justify-center shadow-md"
                        >
                          <svg class="w-3 h-3" fill="currentColor" viewBox="0 0 20 20">
                            <path
                              fill-rule="evenodd"
                              d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z"
                              clip-rule="evenodd"
                            ></path>
                          </svg>
                        </div>
                      } @else {
                        <div
                          class="w-full h-full"
                          [style.background-color]="colorDraft.codigoHex"
                        ></div>
                      }
                      @if (colorDraft.isSelected && isColorIncompleto(colorDraft)) {
                        <span
                          class="absolute -bottom-1 -right-1 w-3 h-3 bg-red-500 rounded-full ring-2 ring-white"
                          title="Color incompleto: falta foto, costo o precio"
                        ></span>
                      }
                    </button>
                  }
                </div>

                <!-- Indicador del color activo -->
                @if (activeColorName()) {
                  <div class="w-full flex items-center justify-center gap-2 min-w-0 animate-fade-in">
                    <p class="text-[10px] text-gray-400 tracking-wider flex-shrink-0">COLOR SELECCIONADO</p>
                    <p class="text-xs font-bold text-black truncate">{{ activeColorName() }}</p>
                  </div>
                }

                <!-- Área de Preview Grande -->
                @if (activeColorPreview()) {
                  <div
                    class="w-full max-w-[200px] md:max-w-[280px] mx-auto aspect-[3/4] bg-white border-2 border-gray-200 flex-shrink-0 overflow-hidden relative group"
                    [class.border-black]="isDragging()"
                    (dragover)="onDragOver($event)"
                    (dragleave)="onDragLeave($event)"
                    (drop)="onDrop($event)"
                  >
                    <img
                      [src]="activeColorPreview()!"
                      alt="Preview"
                      class="w-full h-full object-cover"
                    />

                    <!-- Botón eliminar foto: visible en touch, al hover en desktop -->
                    <button
                      type="button"
                      class="absolute top-3 right-3 bg-red-500 text-white p-2 md:p-3 rounded-full opacity-100 [@media(hover:hover)]:opacity-0 [@media(hover:hover)]:group-hover:opacity-100 transition-all duration-300 hover:bg-red-600 [@media(hover:hover)]:hover:scale-110 shadow-lg"
                      (click)="removeActivePhoto()"
                      title="Eliminar foto"
                    >
                      <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path
                          stroke-linecap="round"
                          stroke-linejoin="round"
                          stroke-width="2"
                          d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"
                        ></path>
                      </svg>
                    </button>
                  </div>
                } @else {
                  <!-- Drag & Drop Area -->
                  <div
                    class="w-full max-w-[200px] md:max-w-[280px] mx-auto aspect-[3/4] border-2 border-dashed border-gray-300 flex flex-col items-center justify-center flex-shrink-0 cursor-pointer hover:border-black transition-colors relative"
                    [class.border-black]="isDragging()"
                    (click)="fileInput.click()"
                    (dragover)="onDragOver($event)"
                    (dragleave)="onDragLeave($event)"
                    (drop)="onDrop($event)"
                  >
                    <svg
                      class="w-12 h-12 md:w-16 md:h-16 text-gray-300 mb-3 md:mb-4"
                      fill="none"
                      stroke="currentColor"
                      viewBox="0 0 24 24"
                    >
                      <path
                        stroke-linecap="round"
                        stroke-linejoin="round"
                        stroke-width="1.5"
                        d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12"
                      ></path>
                    </svg>
                    <p
                      class="text-xs md:text-sm font-bold text-gray-400 mb-2 tracking-wider text-center px-2"
                    >
                      ARRASTRA PARA GUARDAR TUS FOTOS
                    </p>
                    <p class="text-xs text-gray-300">JPG, PNG, WEBP (MAX 10MB)</p>

                    @if (activeColorName()) {
                      <div class="absolute bottom-4 left-0 right-0 text-center">
                        <p class="text-xs text-gray-500">
                          Subiendo foto para:
                          <span class="font-bold text-black">{{ activeColorName() }}</span>
                        </p>
                      </div>
                    }
                  </div>
                }

                <!-- Input oculto para seleccionar archivo -->
                <input
                  #fileInput
                  type="file"
                  class="hidden"
                  accept="image/jpeg,image/png,image/webp"
                  multiple
                  (change)="onFileSelected($event)"
                />

                @if (activeColorPhotos().length > 0) {
                  <div class="w-full">
                    <p class="text-[10px] text-gray-400 mb-2 tracking-wider text-center">
                      GALERÍA DEL COLOR
                    </p>
                    <div class="flex gap-2 overflow-x-auto pb-1">
                      @for (photo of activeColorPhotos(); track $index) {
                        <button
                          type="button"
                          class="w-12 h-14 border-2 flex-shrink-0 overflow-hidden"
                          [class.border-black]="activeColorPhotoIndex() === $index"
                          [class.border-gray-200]="activeColorPhotoIndex() !== $index"
                          (click)="setActivePhotoIndex($index)"
                        >
                          <img [src]="photo.url" alt="Foto" class="w-full h-full object-cover" />
                        </button>
                      }
                    </div>
                  </div>
                }
                @if (activeColorPreview()) {
                  <button
                    type="button"
                    class="px-3 py-2 w-full border border-gray-300 text-xs font-bold tracking-wider text-gray-700 hover:border-black hover:text-black transition-colors"
                    (click)="fileInput.click()"
                  >
                    + AGREGAR MÁS FOTOS
                  </button>
                }

                <!-- Input de Código para el color activo -->
                @if (activeColorPreview()) {
                  @if (activeColorName()) {
                    <div class="bg-white border rounded p-3 w-full">
                      <h2 class="text-[11px] tracking-[0.2em] text-gray-400 font-semibold border-b pb-1 mb-3">Datos del color</h2>
                      <div class="mb-3">
                        <label class="block text-xs font-semibold tracking-[0.15em] text-gray-400 mb-2">
                          CÓDIGO PARA {{ activeColorName()?.toUpperCase() }}
                        </label>
                        <input
                          type="text"
                          class="w-full border-b-2 border-gray-200 focus:border-black outline-none py-2 text-base md:text-sm transition-colors text-center"
                          placeholder="Ej: MOD-001-ROJO"
                          [ngModel]="getActiveColorCodigo()"
                          (ngModelChange)="onActiveColorCodigoChange($event)"
                          name="codigoColor"
                        />
                      </div>

                    </div>
                  }
                }
              </div>
            </div>

            <!-- Columna de formulario -->
            <div class="w-full md:w-auto flex-none md:flex-1 min-w-0 md:min-h-0 md:overflow-y-auto p-4 md:p-6">
              <form class="grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-4">
                <h2 class="md:col-span-2 text-[11px] tracking-[0.2em] text-gray-400 font-semibold border-b pb-1">Información general</h2>
                <!-- Nombre del Modelo -->
                <div class="md:col-span-2">
                  <label class="block text-xs font-semibold tracking-[0.15em] text-gray-400 mb-2">
                    NOMBRE DEL MODELO
                  </label>
                  <input
                    type="text"
                    class="w-full border-b-2 border-gray-200 focus:border-black outline-none py-2 text-base md:text-sm transition-colors"
                    placeholder="Ingresa el nombre"
                    [ngModel]="formDraft().nombreModelo"
                    (ngModelChange)="onNombreModeloChange($event)"
                    name="nombreModelo"
                  />
                </div>

                <!-- Marca -->
                <div>
                  <label class="block text-xs font-semibold tracking-[0.15em] text-gray-400 mb-2">
                    MARCA
                  </label>
                  <div class="flex gap-2 items-center">
                    <select
                      class="w-full border-b-2 border-gray-200 focus:border-black outline-none py-2 text-base md:text-sm bg-transparent transition-colors"
                      [ngModel]="formDraft().idMarca"
                      (ngModelChange)="onMarcaSelected($event)"
                      name="idMarca"
                    >
                      <option [ngValue]="null" disabled>SELECCIONA UNA MARCA</option>
                      <option [ngValue]="'CREATE_NEW'" class="font-bold">
                        + CREAR NUEVA MARCA...
                      </option>
                      @for (marca of opciones().marcas; track marca.id) {
                        <option [ngValue]="marca.id">{{ marca.nombre }}</option>
                      }
                    </select>
                    @if (isValidId(formDraft().idMarca)) {
                      <button
                        type="button"
                        class="text-gray-400 hover:text-black p-1"
                        (click)="onEditMarca(formDraft().idMarca!)"
                        title="Editar marca"
                      >
                        <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path
                            stroke-linecap="round"
                            stroke-linejoin="round"
                            stroke-width="2"
                            d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z"
                          ></path>
                        </svg>
                      </button>
                    }
                  </div>
                </div>

                <!-- Categoría -->
                <div>
                  <label class="block text-xs font-semibold tracking-[0.15em] text-gray-400 mb-2">
                    CATEGORÍA
                  </label>
                  <div class="flex gap-2 items-center">
                    <select
                      class="w-full border-b-2 border-gray-200 focus:border-black outline-none py-2 text-base md:text-sm bg-transparent transition-colors"
                      [ngModel]="formDraft().idCategoria"
                      (ngModelChange)="onCategoriaSelected($event)"
                      name="idCategoria"
                    >
                      <option [ngValue]="null" disabled>SELECCIONA UNA CATEGORÍA</option>
                      <option [ngValue]="'CREATE_NEW'" class="font-bold">
                        + CREAR NUEVA CATEGORÍA...
                      </option>
                      @for (cat of opciones().categorias; track cat.id) {
                        <option [ngValue]="cat.id">{{ cat.nombre }}</option>
                      }
                    </select>
                    @if (isValidId(formDraft().idCategoria)) {
                      <button
                        type="button"
                        class="text-gray-400 hover:text-black p-1"
                        (click)="onEditCategoria(formDraft().idCategoria!)"
                        title="Editar categoría"
                      >
                        <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path
                            stroke-linecap="round"
                            stroke-linejoin="round"
                            stroke-width="2"
                            d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z"
                          ></path>
                        </svg>
                      </button>
                    }
                  </div>
                </div>

                <!-- Estilo / Fit -->
                <div>
                  <label class="block text-xs font-semibold tracking-[0.15em] text-gray-400 mb-3">
                    ESTILO / FIT
                  </label>
                  <div class="flex gap-3 items-center flex-wrap">
                    @for (estilo of opciones().estilos; track estilo.id) {
                      <div class="relative group">
                        <button
                          type="button"
                          class="px-6 py-2 text-xs font-bold tracking-wider transition-all"
                          [class.bg-primary]="formDraft().idEstilo === estilo.id"
                          [class.text-white]="formDraft().idEstilo === estilo.id"
                          [class.bg-white]="formDraft().idEstilo !== estilo.id"
                          [class.text-black]="formDraft().idEstilo !== estilo.id"
                          [class.border]="formDraft().idEstilo !== estilo.id"
                          [class.border-gray-300]="formDraft().idEstilo !== estilo.id"
                          (click)="selectEstilo(estilo.id)"
                        >
                          {{ estilo.nombre.toUpperCase() }}
                        </button>
                        <button
                          type="button"
                          class="absolute -top-2 -right-2 bg-white rounded-full p-1 shadow-md opacity-0 group-hover:opacity-100 transition-opacity text-gray-500 hover:text-black z-10"
                          (click)="$event.stopPropagation(); onEditEstilo(estilo.id)"
                          title="Editar estilo"
                        >
                          <svg class="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path
                              stroke-linecap="round"
                              stroke-linejoin="round"
                              stroke-width="2"
                              d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z"
                            ></path>
                          </svg>
                        </button>
                      </div>
                    }

                    <!-- Botón + para crear nuevo estilo -->
                    <button
                      type="button"
                      class="w-12 h-12 border-2 border-dashed border-gray-300 flex items-center justify-center text-gray-400 hover:border-primary hover:text-primary transition-all"
                      (click)="openMiniModalEstilo()"
                      title="Crear nuevo estilo"
                    >
                      <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path
                          stroke-linecap="round"
                          stroke-linejoin="round"
                          stroke-width="2"
                          d="M12 4v16m8-8H4"
                        ></path>
                      </svg>
                    </button>
                  </div>
                </div>

                <!-- Género -->
                <div>
                  <label class="block text-xs font-semibold tracking-[0.15em] text-gray-400 mb-2">
                    GÉNERO
                  </label>
                  <div class="flex gap-2 items-center">
                    <select
                      class="w-full border-b-2 border-gray-200 focus:border-black outline-none py-2 text-base md:text-sm bg-transparent transition-colors"
                      [ngModel]="formDraft().idGenero"
                      (ngModelChange)="onGeneroSelected($event)"
                      name="idGenero"
                    >
                      <option [ngValue]="null" disabled>SELECCIONA UN GÉNERO</option>
                      <option [ngValue]="'CREATE_NEW'" class="font-bold">
                        + CREAR NUEVO GÉNERO...
                      </option>
                      @for (genero of opciones().generos; track genero.id) {
                        <option [ngValue]="genero.id">{{ genero.nombre.toUpperCase() }}</option>
                      }
                    </select>
                    @if (isValidId(formDraft().idGenero)) {
                      <button
                        type="button"
                        class="text-gray-400 hover:text-black p-1"
                        (click)="onEditGenero(formDraft().idGenero!)"
                        title="Editar género"
                      >
                        <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path
                            stroke-linecap="round"
                            stroke-linejoin="round"
                            stroke-width="2"
                            d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z"
                          ></path>
                        </svg>
                      </button>
                    }
                  </div>
                </div>

                <h2 class="md:col-span-2 flex items-center gap-2 text-[11px] tracking-[0.2em] text-gray-400 font-semibold border-b pb-1">
                  Costo y precio
                  @if (activeColorName()) {
                    <span class="w-3 h-3 rounded-full border border-gray-200 flex-shrink-0" [style.background-color]="activeColorHex()"></span>
                    <span>· {{ activeColorName() }}</span>
                  }
                </h2>
                <!-- Costo Actual -->
                <div>
                  <label class="block text-xs font-semibold tracking-[0.15em] text-gray-400 mb-2">
                    COSTO (Bs.)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    class="w-full border-b-2 border-gray-200 focus:border-black outline-none py-2 text-base md:text-sm transition-colors"
                    placeholder="0.00"
                    [ngModel]="getActiveColorNumber('costoActual')"
                    (ngModelChange)="onActiveColorNumberChange('costoActual', $event)"
                    [disabled]="formDraft().activeColorIdForUpload === null"
                    name="costoColor"
                  />
                </div>

                <!-- Precio -->
                <div>
                  <label class="block text-xs font-semibold tracking-[0.15em] text-gray-400 mb-2">
                    PRECIO (Bs.)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    class="w-full border-b-2 border-gray-200 focus:border-black outline-none py-2 text-base md:text-sm transition-colors"
                    placeholder="0.00"
                    [ngModel]="getActiveColorNumber('precio')"
                    (ngModelChange)="onActiveColorNumberChange('precio', $event)"
                    [disabled]="formDraft().activeColorIdForUpload === null"
                    name="precioColor"
                  />
                </div>
                <div class="md:col-span-2 text-[11px] text-gray-500">
                  @if (formDraft().activeColorIdForUpload === null) {
                    <p class="mb-1">Selecciona o agrega un color para definir su costo y precio</p>
                  }
                  <p>Cada color tiene su propio costo y precio. Cambia de color arriba a la izquierda para editar otro.</p>
                </div>

                <!-- Colores Disponibles -->
                <div class="md:col-span-2">
                  <label class="block text-[11px] tracking-[0.2em] text-gray-400 font-semibold border-b pb-1 mb-3">
                    COLORES DISPONIBLES
                  </label>
                  <div class="flex gap-3 items-center flex-wrap">
                    @for (color of opciones().colores; track color.id) {
                      <div class="relative group">
                        <button
                          type="button"
                          class="w-10 h-10 rounded-full border-4 transition-all relative"
                          [style.background-color]="color.codigoHex"
                          [class.border-black]="isColorSelected(color.id)"
                          [class.border-transparent]="!isColorSelected(color.id)"
                          (click)="toggleColor(color)"
                          [title]="color.nombre + ' (' + color.codigoHex + ')'"
                        >
                          @if (isColorSelected(color.id)) {
                            <svg
                              class="absolute inset-0 m-auto w-5 h-5 text-white drop-shadow-md"
                              fill="currentColor"
                              viewBox="0 0 20 20"
                            >
                              <path
                                fill-rule="evenodd"
                                d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z"
                                clip-rule="evenodd"
                              ></path>
                            </svg>
                          }
                        </button>
                        <button
                          type="button"
                          class="absolute -top-2 -right-2 bg-white rounded-full p-1 shadow-md opacity-0 group-hover:opacity-100 transition-opacity text-gray-500 hover:text-black z-10"
                          (click)="$event.stopPropagation(); onEditColor(color.id)"
                          title="Editar color"
                        >
                          <svg class="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path
                              stroke-linecap="round"
                              stroke-linejoin="round"
                              stroke-width="2"
                              d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z"
                            ></path>
                          </svg>
                        </button>
                      </div>
                    }

                    <!-- Botón + para agregar color -->
                    <button
                      type="button"
                      class="w-10 h-10 rounded-full border-2 border-dashed border-gray-300 flex items-center justify-center text-gray-400 hover:border-black hover:text-black transition-all"
                      (click)="onCreateColor()"
                    >
                      <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path
                          stroke-linecap="round"
                          stroke-linejoin="round"
                          stroke-width="2"
                          d="M12 4v16m8-8H4"
                        ></path>
                      </svg>
                    </button>
                  </div>
                </div>

                <!-- Tallas Disponibles -->
                <div class="md:col-span-2">
                  <label class="block text-[11px] tracking-[0.2em] text-gray-400 font-semibold border-b pb-1 mb-3">
                    TALLAS DISPONIBLES
                  </label>
                  <div class="flex gap-3 items-center flex-wrap">
                    @for (talla of opciones().tallas; track talla.id) {
                      <div class="relative group">
                        <button
                          type="button"
                          class="w-12 h-12 text-sm font-bold transition-all"
                          [class.bg-primary]="isTallaSelected(talla.id)"
                          [class.text-white]="isTallaSelected(talla.id)"
                          [class.bg-white]="!isTallaSelected(talla.id)"
                          [class.text-black]="!isTallaSelected(talla.id)"
                          [class.border]="!isTallaSelected(talla.id)"
                          [class.border-gray-300]="!isTallaSelected(talla.id)"
                          (click)="toggleTalla(talla.id)"
                        >
                          {{ talla.nombre }}
                        </button>
                        <button
                          type="button"
                          class="absolute -top-2 -right-2 bg-white rounded-full p-1 shadow-md opacity-0 group-hover:opacity-100 transition-opacity text-gray-500 hover:text-black z-10"
                          (click)="$event.stopPropagation(); onEditTalla(talla.id)"
                          title="Editar talla"
                        >
                          <svg class="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path
                              stroke-linecap="round"
                              stroke-linejoin="round"
                              stroke-width="2"
                              d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z"
                            ></path>
                          </svg>
                        </button>
                      </div>
                    }

                    <!-- Botón + para agregar talla -->
                    <button
                      type="button"
                      class="w-12 h-12 border-2 border-dashed border-gray-300 flex items-center justify-center text-gray-400 hover:border-black hover:text-black transition-all"
                      (click)="onCreateTalla()"
                    >
                      <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path
                          stroke-linecap="round"
                          stroke-linejoin="round"
                          stroke-width="2"
                          d="M12 4v16m8-8H4"
                        ></path>
                      </svg>
                    </button>
                  </div>
                </div>

                @if (formDraft().idEstilo === null || formDraft().idsTallasSelected.length === 0) {
                  <p class="md:col-span-2 text-[11px] text-amber-600">
                    Sin estilo o sin tallas, el modelo no podrá cargarse en drops ni venderse hasta completarlo.
                  </p>
                }
              </form>
            </div>
          </div>

          <!-- Botones de Acción -->
          <div class="flex-none flex items-center gap-2 md:gap-3 border-t border-gray-100 px-3 md:px-6 py-3 bg-white">
            <p class="flex-1 min-w-0 text-[11px] text-gray-500 truncate md:whitespace-normal" [title]="estadoGuardado()">
              {{ estadoGuardado() }}
            </p>
            <button
              type="button"
              class="flex-shrink-0 px-3 md:px-8 py-3 text-xs md:text-sm font-medium text-gray-600 hover:text-black transition-colors tracking-wider"
              (click)="onClose()"
            >
              CANCELAR
            </button>
            <button
              type="button"
              class="flex-shrink-0 px-3 md:px-8 py-3 bg-primary text-white text-xs md:text-sm font-bold tracking-wider hover:opacity-90 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
              [disabled]="!isFormValid() || !isDirty() || saving()"
              (click)="onSave()"
            >
              {{ saving() ? 'GUARDANDO...' : modeloId() === null ? 'CREAR MODELO' : 'GUARDAR MODELO' }}
            </button>
          </div>
        }
      </div>
    </div>

    <!-- Modal de confirmación para eliminar color con foto -->
    @if (showConfirmDeleteModal()) {
      <div
        class="fixed inset-0 z-[70] flex items-center justify-center bg-black/70 backdrop-blur-sm"
        (click)="closeConfirmDeleteModal()"
      >
        <div class="bg-white p-10 max-w-md shadow-2xl" (click)="$event.stopPropagation()">
          <div class="text-center mb-6">
            <div
              class="mx-auto w-16 h-16 bg-red-100 rounded-full flex items-center justify-center mb-4"
            >
              <svg
                class="w-8 h-8 text-red-600"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  stroke-linecap="round"
                  stroke-linejoin="round"
                  stroke-width="2"
                  d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"
                ></path>
              </svg>
            </div>
            <h3 class="text-2xl font-serif mb-3" style="font-family: 'Playfair Display', serif">
              ¿Eliminar foto?
            </h3>

            <!-- Preview de la foto y color a eliminar -->
            @if (colorToDelete()) {
              <div class="mb-4 flex justify-center">
                <div class="relative">
                  <img
                    [src]="getColorPreviewUrl(colorToDelete()!.id)"
                    alt="Preview"
                    class="w-32 h-40 object-cover border-2 border-gray-200 rounded"
                  />
                  <div
                    class="absolute -bottom-2 -right-2 w-8 h-8 rounded-full border-2 border-white shadow-lg"
                    [style.background-color]="colorToDelete()!.codigoHex"
                  ></div>
                </div>
              </div>
            }

            <p class="text-gray-600 text-sm leading-relaxed">
              El color
              <span class="font-bold text-black">"{{ colorToDelete()?.nombre }}"</span> tiene una
              foto cargada.
              <br />
              ¿Estás seguro de eliminar este color y su foto?
            </p>
          </div>

          <div class="flex gap-3">
            <button
              type="button"
              class="flex-1 px-6 py-3 border-2 border-gray-300 text-gray-700 text-sm font-medium hover:border-black hover:text-black transition-colors"
              (click)="cancelDeleteColorWithPhoto()"
            >
              NO, MANTENER
            </button>
            <button
              type="button"
              class="flex-1 px-6 py-3 bg-red-600 text-white text-sm font-bold hover:bg-red-700 transition-colors"
              (click)="confirmDeleteColorWithPhoto()"
            >
              SÍ, ELIMINAR
            </button>
          </div>
        </div>
      </div>
    }

    <!-- Mini-Modal para crear nueva opción -->
    @if (showMiniModal()) {
      <div
        class="fixed inset-0 z-[60] flex items-center justify-center bg-black/70"
        (click)="closeMiniModal()"
      >
        <div class="bg-white p-8 w-96 shadow-2xl" (click)="$event.stopPropagation()">
          <h3 class="text-xl font-serif mb-6" style="font-family: 'Playfair Display', serif">
            {{ miniModalTitle() }}
          </h3>

          <!-- Input para nombre -->
          <input
            type="text"
            class="w-full border-b-2 border-gray-200 focus:border-black outline-none py-2 text-base md:text-sm mb-6"
            [placeholder]="miniModalPlaceholder()"
            [(ngModel)]="miniModalValue"
            (keyup.enter)="saveMiniModal()"
          />

          <!-- Selector de color (solo visible cuando es tipo 'color') -->
          @if (miniModalType() === 'color') {
            <div class="mb-6">
              <label class="block text-sm font-medium text-gray-700 mb-2">Color</label>
              <div class="flex items-center gap-3">
                <input
                  type="color"
                  class="h-12 w-20 rounded border border-gray-300 cursor-pointer"
                  [(ngModel)]="miniModalColorHex"
                />
                <input
                  type="text"
                  class="flex-1 border-b-2 border-gray-200 focus:border-black outline-none py-2 text-base md:text-sm font-mono"
                  placeholder="#000000"
                  [(ngModel)]="miniModalColorHex"
                  maxlength="7"
                />
              </div>
            </div>
          }

          <div class="flex justify-end gap-3">
            <button
              type="button"
              class="px-6 py-2 text-sm text-gray-600 hover:text-black transition-colors"
              (click)="closeMiniModal()"
            >
              Cancelar
            </button>
            <button
              type="button"
              class="px-6 py-2 bg-black text-white text-sm font-bold hover:bg-gray-800 transition-colors"
              (click)="saveMiniModal()"
            >
              Guardar
            </button>
          </div>
        </div>
      </div>
    }
  `,
})
export class NuevoModeloModalComponent {
  private catalogoService = inject(CatalogoAdminService);
  private cloudinaryService = inject(CloudinaryService);
  private toastService = inject(ToastService);

  // Inputs
  opciones = input.required<OpcionesCatalogoDTO>();
  modeloId = input<number | null>(null); // Si es null, es modo crear; si tiene ID, es modo editar

  // Outputs
  closed = output<void>();
  modeloCreated = output<void>();
  modeloGuardado = output<number>(); // id del modelo creado/actualizado (usado desde Drops)
  opcionesUpdated = output<void>(); // Para notificar al padre que recargue opciones

  constructor() {
    // Cargar datos cuando se recibe un modeloId para editar
    effect(() => {
      const id = this.modeloId();
      if (id !== null) {
        this.loadModeloForEdit(id);
      }
    });
  }

  /**
   * Carga un modelo existente para editarlo
   */
  loadModeloForEdit(id: number): void {
    this.loading.set(true);
    this.catalogoService.getModeloById(id).subscribe({
      next: (modelo) => {
        // Extraer IDs de tallas desde las variantes de los colores
        const tallasIds = new Set<number>();
        modelo.colores.forEach((colorModelo) => {
          // Validar que variantes existe (solo viene en detalle)
          if (colorModelo.variantes) {
            colorModelo.variantes.forEach((variante) => {
              tallasIds.add(variante.talla.id);
            });
          }
        });

        // Preparar colores con sus fotos
        const coloresDraft: ColorDraftDTO[] = modelo.colores.map((colorModelo) => {
          const fotos = this.normalizePhotoUrls(
            colorModelo.fotos && colorModelo.fotos.length > 0
              ? colorModelo.fotos
              : colorModelo.fotoUrl
                ? [colorModelo.fotoUrl]
                : [],
          );

          return {
            idColor: colorModelo.color.id,
            nombreColor: colorModelo.color.nombre,
            codigoHex: colorModelo.color.codigoHex,
            codigo: colorModelo.codigo || '',
            precio: colorModelo.precio ?? modelo.precio ?? null,
            costoActual: colorModelo.costoActual ?? modelo.costoActual ?? null,
            photos: fotos.map((url) => ({ file: null, url })),
            activePhotoIndex: 0,
            isSelected: true,
          };
        });

        // Actualizar el formulario con los datos del modelo
        this.formDraft.set({
          nombreModelo: modelo.nombre,
          precio: modelo.precio || 0,
          costoActual: modelo.costoActual ?? 0,
          idMarca: modelo.marca.id,
          idCategoria: modelo.categoria.id,
          idEstilo: modelo.estilo?.id ?? null,
          idGenero: modelo.genero?.id ?? null,
          idsTallasSelected: Array.from(tallasIds),
          coloresDraft: coloresDraft,
          activeColorIdForUpload: coloresDraft.length > 0 ? coloresDraft[0].idColor : null,
        });
        this.initialSnapshot.set(serializeDraft(this.formDraft()));
        this.initialTallasCount.set(tallasIds.size);
        this.tallasOriginales.set(new Set(tallasIds));
        this.loading.set(false);
        this.catalogoService.getImpactoTallas(id).subscribe({
          next: (lista) => this.impactoTallas.set(new Map(lista.map((i) => [i.idTalla, i]))),
          error: (e) => console.error('Error cargando impacto de tallas:', e),
        });
      },
      error: (err) => {
        console.error('Error cargando modelo:', err);
        this.toastService.error('Error al cargar el modelo', 4000);
        this.loading.set(false);
      },
    });
  }

  // Estado del formulario
  formDraft = signal<FormDraftState>({
    nombreModelo: '',
    precio: 0,
    costoActual: 0,
    idMarca: null,
    idCategoria: null,
    idEstilo: null,
    idGenero: null,
    idsTallasSelected: [],
    coloresDraft: [],
    activeColorIdForUpload: null,
  });
  initialSnapshot = signal<string | null>(null);
  initialTallasCount = signal(0);
  /** Tallas que el modelo tenía al abrirlo (quitarlas borra variantes) */
  tallasOriginales = signal<Set<number>>(new Set());
  /** Impacto de quitar cada talla (stock, drops, ventas) */
  impactoTallas = signal<Map<number, TallaImpactoDTO>>(new Map());

  isDirty = computed(
    () =>
      this.modeloId() === null ||
      this.initialSnapshot() === null ||
      serializeDraft(this.formDraft()) !== this.initialSnapshot(),
  );

  readonly isColorIncompleto = isColorIncompleto;

  // Estado del drag & drop
  isDragging = signal<boolean>(false);
  saving = signal<boolean>(false);
  loading = signal<boolean>(false);

  // Modal de confirmación para eliminar color con foto
  showConfirmDeleteModal = signal<boolean>(false);
  colorToDelete = signal<ColorDTO | null>(null);

  // Mini-modal state
  showMiniModal = signal<boolean>(false);
  miniModalType = signal<'marca' | 'categoria' | 'estilo' | 'genero' | 'talla' | 'color' | null>(
    null,
  );
  miniModalMode = signal<'create' | 'edit'>('create');
  miniModalId = signal<number | null>(null);
  miniModalTitle = signal<string>('');
  miniModalPlaceholder = signal<string>('');
  miniModalValue = ''; // Propiedad normal para ngModel
  miniModalColorHex = '#000000'; // Para el color hex (solo en tipo 'color')

  // Computed
  activeColorPreview = computed(() => {
    const color = this.getActiveColorDraft();
    if (!color || color.photos.length === 0) return null;
    const safeIndex = Math.min(color.activePhotoIndex, color.photos.length - 1);
    return color.photos[safeIndex]?.url || null;
  });

  activeColorPhotos = computed(() => {
    const color = this.getActiveColorDraft();
    return color?.photos ?? [];
  });

  activeColorPhotoIndex = computed(() => {
    const color = this.getActiveColorDraft();
    return color?.activePhotoIndex ?? 0;
  });

  activeColorName = computed(() => {
    const activeId = this.formDraft().activeColorIdForUpload;
    if (!activeId) return null;
    const color = this.formDraft().coloresDraft.find((c) => c.idColor === activeId);
    return color?.nombreColor || null;
  });

  activeColorHex = computed(() => this.getActiveColorDraft()?.codigoHex ?? null);

  isFormValid = computed(() => {
    const draft = this.formDraft();
    const selectedColors = draft.coloresDraft.filter((c) => c.isSelected);
    return (
      draft.nombreModelo.trim() !== '' &&
      draft.idMarca !== null &&
      draft.idCategoria !== null &&
      selectedColors.length > 0 &&
      selectedColors.every((c) => !isColorIncompleto(c)) &&
      (this.modeloId() === null || this.initialTallasCount() === 0 || draft.idsTallasSelected.length > 0)
    );
  });

  estadoGuardado = computed(() => {
    const draft = this.formDraft();
    const faltantes: string[] = [];
    if (!draft.nombreModelo.trim()) faltantes.push('nombre');
    if (draft.idMarca === null) faltantes.push('marca');
    if (draft.idCategoria === null) faltantes.push('categoría');

    const selectedColors = draft.coloresDraft.filter((c) => c.isSelected);
    if (selectedColors.length === 0) faltantes.push('color');
    for (const color of selectedColors) {
      if (!isColorIncompleto(color)) continue;
      if (color.photos.length === 0) faltantes.push(`foto de ${color.nombreColor}`);
      if (
        color.precio === null ||
        !(color.precio > 0) ||
        color.costoActual === null ||
        !(color.costoActual >= 0)
      ) {
        faltantes.push(`costo/precio de ${color.nombreColor}`);
      }
    }
    if (
      this.modeloId() !== null &&
      this.initialTallasCount() > 0 &&
      draft.idsTallasSelected.length === 0
    ) {
      faltantes.push('al menos una talla');
    }

    if (faltantes.length > 0) {
      const extra = faltantes.length > 3 ? ` y ${faltantes.length - 3} más` : '';
      return `Falta: ${faltantes.slice(0, 3).join(', ')}${extra}`;
    }
    return this.isDirty() ? 'Listo para guardar' : 'Sin cambios';
  });

  // Métodos de Drag & Drop
  onDragOver(event: DragEvent) {
    event.preventDefault();
    this.isDragging.set(true);
  }

  onDragLeave(event: DragEvent) {
    event.preventDefault();
    this.isDragging.set(false);
  }

  onDrop(event: DragEvent) {
    event.preventDefault();
    this.isDragging.set(false);

    const files = event.dataTransfer?.files;
    if (files && files.length > 0) {
      this.handleFiles(Array.from(files));
    }
  }

  onFileSelected(event: Event) {
    const input = event.target as HTMLInputElement;
    if (input.files && input.files.length > 0) {
      this.handleFiles(Array.from(input.files));
    }
    input.value = '';
  }

  private handleFiles(files: File[]) {
    const activeId = this.formDraft().activeColorIdForUpload;
    if (!activeId) {
      this.toastService.error('Selecciona un color primero', 3000);
      return;
    }

    const validFiles: File[] = [];

    files.forEach((file) => {
      if (!file.type.match(/image\/(jpeg|png|webp)/)) {
        return;
      }
      if (file.size > 10 * 1024 * 1024) {
        return;
      }
      validFiles.push(file);
    });

    if (validFiles.length === 0) {
      this.toastService.error('Solo se permiten JPG, PNG o WEBP de hasta 10MB', 3000);
      return;
    }

    Promise.all(
      validFiles.map((file) =>
        this.fileToDataUrl(file).then((url) => ({
          file,
          url,
          signature: this.fileSignature(file),
        })),
      ),
    ).then((newPhotos) => {
      void this.avisarFotosChicas(newPhotos.map((photo) => photo.url));
      this.formDraft.update((d) => {
        const updatedColors = d.coloresDraft.map((color) => {
          if (color.idColor !== activeId) {
            return color;
          }

          const existingSignatures = new Set(
            color.photos
              .filter((photo) => photo.file)
              .map((photo) => this.fileSignature(photo.file!)),
          );
          const dedupedPhotos = newPhotos
            .filter((photo) => !existingSignatures.has(photo.signature))
            .map((photo) => ({ file: photo.file, url: photo.url }));

          const mergedPhotos = [...color.photos, ...dedupedPhotos];
          return {
            ...color,
            photos: mergedPhotos,
            activePhotoIndex: mergedPhotos.length > 0 ? mergedPhotos.length - 1 : 0,
          };
        });

        return { ...d, coloresDraft: updatedColors };
      });
    });
  }

  // Helper para validar ID en template
  isValidId(id: number | null): boolean {
    return typeof id === 'number' && id > 0;
  }

  // Métodos de selección
  onNombreModeloChange(nombreModelo: string) {
    this.formDraft.update((d) => ({ ...d, nombreModelo }));
  }

  selectEstilo(id: number) {
    this.formDraft.update((d) => ({ ...d, idEstilo: id }));
  }

  toggleColor(color: ColorDTO) {
    const draft = this.formDraft();
    const existing = draft.coloresDraft.find((c) => c.idColor === color.id);

    if (existing) {
      // Si está seleccionado y tiene foto, pedir confirmación
      if (existing.isSelected && existing.photos.length > 0) {
        this.colorToDelete.set(color);
        this.showConfirmDeleteModal.set(true);
        return;
      }

      // Si no tiene foto o ya está deseleccionado, toggle normal
      const updated = draft.coloresDraft.map((c) =>
        c.idColor === color.id ? { ...c, isSelected: !c.isSelected } : c,
      );
      this.formDraft.update((d) => ({ ...d, coloresDraft: updated }));

      // Si deseleccionamos y no tiene foto, removerlo de la lista
      if (existing.isSelected && existing.photos.length === 0) {
        this.formDraft.update((d) => ({
          ...d,
          coloresDraft: d.coloresDraft.filter((c) => c.idColor !== color.id),
        }));
        this.toastService.success(`Color "${color.nombre}" removido`, 2000);
      }
    } else {
      // Agregar y seleccionar
      const newColor: ColorDraftDTO = {
        idColor: color.id,
        nombreColor: color.nombre,
        codigoHex: color.codigoHex,
        codigo: '', // Código vacío inicialmente
        precio: null, // Hereda el precio base del modelo
        costoActual: null, // Hereda el costo base del modelo
        photos: [],
        activePhotoIndex: 0,
        isSelected: true,
      };
      this.formDraft.update((d) => ({
        ...d,
        coloresDraft: [...d.coloresDraft, newColor],
        activeColorIdForUpload: color.id,
      }));
    }
  }

  confirmDeleteColorWithPhoto() {
    const color = this.colorToDelete();
    if (!color) return;

    const draft = this.formDraft();

    // Remover el color de la lista
    const updatedColors = draft.coloresDraft.filter((c) => c.idColor !== color.id);

    // Si el color activo era el que eliminamos, limpiar activeColorIdForUpload
    const newActiveId =
      draft.activeColorIdForUpload === color.id ? null : draft.activeColorIdForUpload;

    this.formDraft.update((d) => ({
      ...d,
      coloresDraft: updatedColors,
      activeColorIdForUpload: newActiveId,
    }));

    this.toastService.success(`Color "${color.nombre}" y su foto eliminados`, 3000);
    this.closeConfirmDeleteModal();
  }

  cancelDeleteColorWithPhoto() {
    this.closeConfirmDeleteModal();
  }

  closeConfirmDeleteModal() {
    this.showConfirmDeleteModal.set(false);
    this.colorToDelete.set(null);
  }

  getColorPreviewUrl(colorId: number): string | null {
    const color = this.formDraft().coloresDraft.find((c) => c.idColor === colorId);
    return color?.photos?.[0]?.url || null;
  }

  getColorCoverUrl(colorDraft: ColorDraftDTO): string | null {
    return colorDraft.photos?.[0]?.url || null;
  }

  hasPhotos(colorDraft: ColorDraftDTO): boolean {
    return colorDraft.photos.length > 0;
  }

  isColorSelected(id: number): boolean {
    return this.formDraft().coloresDraft.some((c) => c.idColor === id && c.isSelected);
  }

  setActiveColorForUpload(id: number) {
    this.formDraft.update((d) => ({ ...d, activeColorIdForUpload: id }));
  }

  setActivePhotoIndex(index: number) {
    const activeId = this.formDraft().activeColorIdForUpload;
    if (!activeId) return;

    this.formDraft.update((d) => ({
      ...d,
      coloresDraft: d.coloresDraft.map((color) =>
        color.idColor === activeId
          ? {
              ...color,
              activePhotoIndex: Math.max(0, Math.min(index, color.photos.length - 1)),
            }
          : color,
      ),
    }));
  }

  getActiveColorCodigo(): string {
    const activeId = this.formDraft().activeColorIdForUpload;
    if (!activeId) return '';

    const color = this.formDraft().coloresDraft.find((c) => c.idColor === activeId);
    return color?.codigo || '';
  }

  onActiveColorCodigoChange(newCodigo: string) {
    const activeId = this.formDraft().activeColorIdForUpload;
    if (!activeId) return;

    const draft = this.formDraft();
    const updatedColors = draft.coloresDraft.map((c) => {
      if (c.idColor === activeId) {
        return { ...c, codigo: newCodigo };
      }
      return c;
    });

    this.formDraft.update((d) => ({ ...d, coloresDraft: updatedColors }));
  }

  getActiveColorNumber(field: 'precio' | 'costoActual'): number | null {
    return this.getActiveColorDraft()?.[field] ?? null;
  }

  onActiveColorNumberChange(field: 'precio' | 'costoActual', value: number | string | null) {
    const activeId = this.formDraft().activeColorIdForUpload;
    if (!activeId) return;

    // Vacío o inválido => null (color incompleto hasta definir el valor)
    const parsed = value === null || value === '' ? NaN : Number(value);
    const normalized = Number.isFinite(parsed) ? parsed : null;

    this.formDraft.update((d) => ({
      ...d,
      coloresDraft: d.coloresDraft.map((c) =>
        c.idColor === activeId ? { ...c, [field]: normalized } : c,
      ),
    }));
  }

  removeActivePhoto() {
    const activeId = this.formDraft().activeColorIdForUpload;
    if (!activeId) return;

    const draft = this.formDraft();
    const updatedColors = draft.coloresDraft.map((c) => {
      if (c.idColor === activeId) {
        if (c.photos.length === 0) {
          return c;
        }

        const safeIndex = Math.min(c.activePhotoIndex, c.photos.length - 1);
        const updatedPhotos = c.photos.filter((_, index) => index !== safeIndex);
        return {
          ...c,
          photos: updatedPhotos,
          activePhotoIndex: updatedPhotos.length === 0 ? 0 : Math.max(0, safeIndex - 1),
        };
      }
      return c;
    });

    this.formDraft.update((d) => ({ ...d, coloresDraft: updatedColors }));
    this.toastService.success('Foto eliminada de la galería', 3000);
  }

  toggleTalla(id: number) {
    const draft = this.formDraft();
    const isSelected = draft.idsTallasSelected.includes(id);

    if (isSelected) {
      // Editando: quitar una talla que ya existía borra sus variantes al guardar → avisar y permitir deshacer
      const esOriginal = this.modeloId() !== null && this.tallasOriginales().has(id);
      const impacto = this.impactoTallas().get(id);
      const nombre = this.opciones().tallas.find((t) => t.id === id)?.nombre ?? '';
      if (esOriginal && impacto && !impacto.eliminable) {
        this.toastService.warning(impacto.motivo ?? `La talla ${nombre} no se puede quitar.`, 7000);
        return;
      }
      this.formDraft.update((d) => ({
        ...d,
        idsTallasSelected: d.idsTallasSelected.filter((t) => t !== id),
      }));
      if (esOriginal) {
        this.toastService.showUndo(
          `La talla ${nombre} se quitará de todos los colores del modelo al guardar.`,
          {
            duration: 6000,
            onCommit: () => {},
            onUndo: () =>
              this.formDraft.update((d) =>
                d.idsTallasSelected.includes(id)
                  ? d
                  : { ...d, idsTallasSelected: [...d.idsTallasSelected, id] },
              ),
          },
        );
      }
    } else {
      this.formDraft.update((d) => ({
        ...d,
        idsTallasSelected: [...d.idsTallasSelected, id],
      }));
    }
  }

  isTallaSelected(id: number): boolean {
    return this.formDraft().idsTallasSelected.includes(id);
  }

  // Manejar cambio en select de Marca
  onMarcaSelected(value: number | string | null) {
    if (value === 'CREATE_NEW') {
      this.formDraft.update((d) => ({ ...d, idMarca: null }));
      this.openMiniModalMarca();
    } else {
      this.formDraft.update((d) => ({ ...d, idMarca: value as number | null }));
    }
  }

  // Manejar cambio en select de Categoría
  onCategoriaSelected(value: number | string | null) {
    if (value === 'CREATE_NEW') {
      this.formDraft.update((d) => ({ ...d, idCategoria: null }));
      this.openMiniModalCategoria();
    } else {
      this.formDraft.update((d) => ({ ...d, idCategoria: value as number | null }));
    }
  }

  // Manejar cambio en select de Género
  onGeneroSelected(value: number | string | null) {
    if (value === 'CREATE_NEW') {
      this.formDraft.update((d) => ({ ...d, idGenero: null }));
      this.openMiniModalGenero();
    } else {
      this.formDraft.update((d) => ({ ...d, idGenero: value as number | null }));
    }
  }

  // Mini-modales para crear opciones
  openMiniModalMarca() {
    this.miniModalType.set('marca');
    this.miniModalMode.set('create');
    this.miniModalId.set(null);
    this.miniModalTitle.set('Nueva Marca');
    this.miniModalPlaceholder.set('Nombre de la marca');
    this.miniModalValue = '';
    this.showMiniModal.set(true);
  }

  openMiniModalCategoria() {
    this.miniModalType.set('categoria');
    this.miniModalMode.set('create');
    this.miniModalId.set(null);
    this.miniModalTitle.set('Nueva Categoría');
    this.miniModalPlaceholder.set('Nombre de la categoría');
    this.miniModalValue = '';
    this.showMiniModal.set(true);
  }

  openMiniModalEstilo() {
    this.miniModalType.set('estilo');
    this.miniModalMode.set('create');
    this.miniModalId.set(null);
    this.miniModalTitle.set('Nuevo Estilo');
    this.miniModalPlaceholder.set('Nombre del estilo');
    this.miniModalValue = '';
    this.showMiniModal.set(true);
  }

  openMiniModalGenero() {
    this.miniModalType.set('genero');
    this.miniModalMode.set('create');
    this.miniModalId.set(null);
    this.miniModalTitle.set('Nuevo Género');
    this.miniModalPlaceholder.set('Nombre del género');
    this.miniModalValue = '';
    this.showMiniModal.set(true);
  }

  onCreateColor() {
    this.miniModalType.set('color');
    this.miniModalMode.set('create');
    this.miniModalId.set(null);
    this.miniModalTitle.set('Nuevo Color');
    this.miniModalPlaceholder.set('Nombre del color');
    this.miniModalValue = '';
    this.miniModalColorHex = '#000000';
    this.showMiniModal.set(true);
  }

  onCreateTalla() {
    this.miniModalType.set('talla');
    this.miniModalMode.set('create');
    this.miniModalId.set(null);
    this.miniModalTitle.set('Nueva Talla');
    this.miniModalPlaceholder.set('Nombre de la talla (ej: XL)');
    this.miniModalValue = '';
    this.showMiniModal.set(true);
  }

  closeMiniModal() {
    this.showMiniModal.set(false);
    this.miniModalType.set(null);
    this.miniModalMode.set('create');
    this.miniModalId.set(null);
    this.miniModalValue = '';
    this.miniModalColorHex = '#000000';
  }

  // Métodos de edición
  onEditMarca(id: number) {
    const marca = this.opciones().marcas.find((m) => m.id === id);
    if (!marca) return;
    this.miniModalType.set('marca');
    this.miniModalMode.set('edit');
    this.miniModalId.set(id);
    this.miniModalTitle.set('EDITAR MARCA');
    this.miniModalPlaceholder.set('Nombre de la marca');
    this.miniModalValue = marca.nombre;
    this.showMiniModal.set(true);
  }

  onEditCategoria(id: number) {
    const cat = this.opciones().categorias.find((c) => c.id === id);
    if (!cat) return;
    this.miniModalType.set('categoria');
    this.miniModalMode.set('edit');
    this.miniModalId.set(id);
    this.miniModalTitle.set('EDITAR CATEGORÍA');
    this.miniModalPlaceholder.set('Nombre de la categoría');
    this.miniModalValue = cat.nombre;
    this.showMiniModal.set(true);
  }

  onEditEstilo(id: number) {
    const estilo = this.opciones().estilos.find((c) => c.id === id);
    if (!estilo) return;
    this.miniModalType.set('estilo');
    this.miniModalMode.set('edit');
    this.miniModalId.set(id);
    this.miniModalTitle.set('EDITAR ESTILO');
    this.miniModalPlaceholder.set('Nombre del estilo');
    this.miniModalValue = estilo.nombre;
    this.showMiniModal.set(true);
  }

  onEditGenero(id: number) {
    const genero = this.opciones().generos?.find((g) => g.id === id);
    if (!genero) return;
    this.miniModalType.set('genero');
    this.miniModalMode.set('edit');
    this.miniModalId.set(id);
    this.miniModalTitle.set('EDITAR GÉNERO');
    this.miniModalPlaceholder.set('Nombre del género');
    this.miniModalValue = genero.nombre;
    this.showMiniModal.set(true);
  }

  onEditTalla(id: number) {
    const talla = this.opciones().tallas.find((t) => t.id === id);
    if (!talla) return;
    this.miniModalType.set('talla');
    this.miniModalMode.set('edit');
    this.miniModalId.set(id);
    this.miniModalTitle.set('EDITAR TALLA');
    this.miniModalPlaceholder.set('Nombre de la talla');
    this.miniModalValue = talla.nombre;
    this.showMiniModal.set(true);
  }

  onEditColor(id: number) {
    const color = this.opciones().colores.find((c) => c.id === id);
    if (!color) return;
    this.miniModalType.set('color');
    this.miniModalMode.set('edit');
    this.miniModalId.set(id);
    this.miniModalTitle.set('EDITAR COLOR');
    this.miniModalPlaceholder.set('Nombre del color');
    this.miniModalValue = color.nombre;
    this.miniModalColorHex = color.codigoHex;
    this.showMiniModal.set(true);
  }

  saveMiniModal() {
    const value = this.miniModalValue.trim();
    if (!value) return;

    const type = this.miniModalType();
    const mode = this.miniModalMode();
    const id = this.miniModalId();

    this.saving.set(true);

    const successCallback = (msg: string) => {
      this.toastService.success(msg, 4000);
      this.saving.set(false);
      this.closeMiniModal();
      this.opcionesUpdated.emit();
    };

    const errorCallback = (err: any, msg: string) => {
      console.error(msg, err);
      this.toastService.error(msg, 4000);
      this.saving.set(false);
    };

    switch (type) {
      case 'marca':
        if (mode === 'create') {
          this.catalogoService.createMarca(value).subscribe({
            next: (nuevaMarca) => {
              successCallback(`Marca "${nuevaMarca.nombre}" creada`);
              this.formDraft.update((d) => ({ ...d, idMarca: nuevaMarca.id }));
            },
            error: (err) => errorCallback(err, 'Error al crear la marca'),
          });
        } else {
          this.catalogoService.updateMarca(id!, value).subscribe({
            next: (marca) => successCallback(`Marca "${marca.nombre}" actualizada`),
            error: (err) => errorCallback(err, 'Error al actualizar la marca'),
          });
        }
        break;

      case 'categoria':
        if (mode === 'create') {
          this.catalogoService.createCategoria(value).subscribe({
            next: (nuevaCategoria) => {
              successCallback(`Categoría "${nuevaCategoria.nombre}" creada`);
              this.formDraft.update((d) => ({ ...d, idCategoria: nuevaCategoria.id }));
            },
            error: (err) => errorCallback(err, 'Error al crear la categoría'),
          });
        } else {
          this.catalogoService.updateCategoria(id!, value).subscribe({
            next: (cat) => successCallback(`Categoría "${cat.nombre}" actualizada`),
            error: (err) => errorCallback(err, 'Error al actualizar la categoría'),
          });
        }
        break;

      case 'estilo':
        if (mode === 'create') {
          this.catalogoService.createEstilo(value).subscribe({
            next: (nuevoEstilo) => {
              successCallback(`Estilo "${nuevoEstilo.nombre}" creado`);
              this.formDraft.update((d) => ({ ...d, idEstilo: nuevoEstilo.id }));
            },
            error: (err) => errorCallback(err, 'Error al crear el estilo'),
          });
        } else {
          this.catalogoService.updateEstilo(id!, value).subscribe({
            next: (estilo) => successCallback(`Estilo "${estilo.nombre}" actualizado`),
            error: (err) => errorCallback(err, 'Error al actualizar el estilo'),
          });
        }
        break;

      case 'genero':
        if (mode === 'create') {
          this.catalogoService.createGenero(value).subscribe({
            next: (nuevoGenero) => {
              successCallback(`Género "${nuevoGenero.nombre}" creado`);
              this.formDraft.update((d) => ({ ...d, idGenero: nuevoGenero.id }));
            },
            error: (err) => errorCallback(err, 'Error al crear el género'),
          });
        } else {
          this.catalogoService.updateGenero(id!, value).subscribe({
            next: (genero) => successCallback(`Género "${genero.nombre}" actualizado`),
            error: (err) => errorCallback(err, 'Error al actualizar el género'),
          });
        }
        break;

      case 'talla':
        if (mode === 'create') {
          this.catalogoService.createTalla(value).subscribe({
            next: (nuevaTalla) => {
              successCallback(`Talla "${nuevaTalla.nombre}" creada`);
              this.formDraft.update((d) => ({
                ...d,
                idsTallasSelected: [...d.idsTallasSelected, nuevaTalla.id],
              }));
            },
            error: (err) => errorCallback(err, 'Error al crear la talla'),
          });
        } else {
          this.catalogoService.updateTalla(id!, value).subscribe({
            next: (talla) => successCallback(`Talla "${talla.nombre}" actualizada`),
            error: (err) => errorCallback(err, 'Error al actualizar la talla'),
          });
        }
        break;

      case 'color':
        if (mode === 'create') {
          this.catalogoService.createColor(value, this.miniModalColorHex).subscribe({
            next: (nuevoColor) => {
              successCallback(`Color "${nuevoColor.nombre}" creado`);
              const newColorDraft: ColorDraftDTO = {
                idColor: nuevoColor.id,
                nombreColor: nuevoColor.nombre,
                codigoHex: nuevoColor.codigoHex,
                codigo: '', // Código vacío inicialmente
        precio: null, // Hereda el precio base del modelo
        costoActual: null, // Hereda el costo base del modelo
                photos: [],
                activePhotoIndex: 0,
                isSelected: true,
              };
              this.formDraft.update((d) => ({
                ...d,
                coloresDraft: [...d.coloresDraft, newColorDraft],
                activeColorIdForUpload: nuevoColor.id,
              }));
            },
            error: (err) => errorCallback(err, 'Error al crear el color'),
          });
        } else {
          this.catalogoService.updateColor(id!, value, this.miniModalColorHex).subscribe({
            next: (color) => successCallback(`Color "${color.nombre}" actualizado`),
            error: (err) => errorCallback(err, 'Error al actualizar el color'),
          });
        }
        break;
    }
  }

  // Guardar modelo
  onSave() {
    if (!this.isFormValid() || !this.isDirty() || this.saving()) return;

    this.saving.set(true);

    const draft = this.formDraft();
    const idCategoria = draft.idCategoria!;
    const isEditMode = this.modeloId() !== null;
    const selectedColors = draft.coloresDraft.filter((color) => color.isSelected);

    if (selectedColors.length === 0 || selectedColors.some((color) => color.photos.length === 0)) {
      this.saving.set(false);
      this.toastService.error('Cada color seleccionado debe tener al menos una foto', 4000);
      return;
    }

    const uploadObservables = selectedColors.map((color) => {
      const existingUrls = color.photos.filter((photo) => !photo.file).map((photo) => photo.url);
      const newFiles = color.photos.filter((photo) => photo.file).map((photo) => photo.file!);

      if (newFiles.length === 0) {
        return of(this.normalizePhotoUrls(existingUrls));
      }

      return forkJoin(
        newFiles.map((file) => this.cloudinaryService.uploadImage(file, idCategoria.toString())),
      ).pipe(map((uploadedUrls) => this.normalizePhotoUrls([...existingUrls, ...uploadedUrls])));
    });

    forkJoin(uploadObservables).subscribe({
      next: (uploadedPhotosByColor) => {
        const coloresPayload = selectedColors.map((color, index) => ({
          idColor: color.idColor,
          fotoUrl: uploadedPhotosByColor[index][0] || '',
          fotos: uploadedPhotosByColor[index],
          codigo: color.codigo || '',
          precio: color.precio!,
          costoActual: color.costoActual!,
        }));

        this.saveModeloToBackend(coloresPayload, draft, isEditMode);
      },
      error: (err) => {
        this.saving.set(false);
        console.error('Error al subir imágenes a Cloudinary:', err);
        const errorMessage =
          (err && (err.message || err.error?.error?.message || err.error?.message)) ||
          'Error al subir las imágenes';
        this.toastService.error(errorMessage, 5000);
      },
    });
  }

  private saveModeloToBackend(
    coloresPayload: CreateModeloPayloadDTO['colores'],
    draft: FormDraftState,
    isEditMode: boolean,
  ) {
    // La validación garantiza que todos los colores seleccionados tengan importes explícitos.
    const selectedColors = draft.coloresDraft.filter((color) => color.isSelected);
    const colorMenorPrecio = selectedColors.reduce((menor, color) =>
      color.precio! < menor.precio! ? color : menor,
    );
    const payload: CreateModeloPayloadDTO = {
      nombreModelo: draft.nombreModelo,
      precio: colorMenorPrecio.precio!,
      costoActual: colorMenorPrecio.costoActual!,
      idMarca: draft.idMarca!,
      idCategoria: draft.idCategoria!,
      idEstilo: draft.idEstilo!,
      idGenero: draft.idGenero!,
      colores: coloresPayload,
      idsTallas: draft.idsTallasSelected,
    };

    const saveObservable = isEditMode
      ? this.catalogoService.updateModelo(this.modeloId()!, payload)
      : this.catalogoService.createModelo(payload);

    saveObservable.subscribe({
      next: (saved) => {
        this.saving.set(false);
        const savedId = isEditMode ? this.modeloId() : saved?.id;
        if (savedId) {
          this.modeloGuardado.emit(savedId);
        }
        this.toastService.success(
          isEditMode ? 'Modelo actualizado exitosamente' : 'Modelo creado exitosamente',
          4000,
        );
        this.modeloCreated.emit();
        this.onClose();
      },
      error: (err) => {
        this.saving.set(false);
        console.error(isEditMode ? 'Error al actualizar modelo:' : 'Error al crear modelo:', err);
        this.toastService.error(
          err?.error?.mensaje ??
            (isEditMode ? 'Error al actualizar el modelo' : 'Error al crear el modelo'),
          err?.error?.mensaje ? 8000 : 4000,
        );
      },
    });
  }

  private getActiveColorDraft(): ColorDraftDTO | undefined {
    const activeId = this.formDraft().activeColorIdForUpload;
    if (!activeId) return undefined;
    return this.formDraft().coloresDraft.find((color) => color.idColor === activeId);
  }

  private normalizePhotoUrls(urls: string[]): string[] {
    const cleaned = urls.map((url) => url.trim()).filter((url) => url.length > 0);
    return Array.from(new Set(cleaned));
  }

  /** Avisa (sin bloquear) si alguna foto mide menos que el mínimo para verse nítida en el catálogo. */
  private async avisarFotosChicas(urls: string[]): Promise<void> {
    const MINIMO = 1000;
    const lados = await Promise.all(
      urls.map(
        (url) =>
          new Promise<number>((resolve) => {
            const img = new Image();
            img.onload = () => resolve(Math.min(img.naturalWidth, img.naturalHeight));
            img.onerror = () => resolve(Infinity);
            img.src = url;
          }),
      ),
    );
    const chicas = lados.filter((lado) => lado < MINIMO);
    if (chicas.length === 0) return;
    const menor = Math.min(...chicas);
    this.toastService.warning(
      `${chicas.length === 1 ? 'La foto mide' : `${chicas.length} fotos miden`} ` +
        `${chicas.length === 1 ? '' : 'desde '}${menor}px: se verá pixelada en el catálogo. ` +
        `Usa fotos de al menos ${MINIMO}px (ideal 1500px, cuadradas, fondo claro).`,
      8000,
    );
  }

  private fileToDataUrl(file: File): Promise<string> {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = (event) => resolve((event.target?.result as string) || '');
      reader.onerror = () => reject(reader.error);
      reader.readAsDataURL(file);
    });
  }

  private fileSignature(file: File): string {
    return `${file.name}-${file.size}-${file.lastModified}`;
  }

  onClose() {
    this.closed.emit();
  }

  onBackdropClick(event: MouseEvent) {
    if (event.target === event.currentTarget) {
      this.onClose();
    }
  }
}
