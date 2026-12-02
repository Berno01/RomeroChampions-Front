import { Injectable, signal } from '@angular/core';

export interface Toast {
  id: number;
  type: 'success' | 'error' | 'info' | 'warning';
  message: string;
  duration?: number;
  /** Botón de acción (ej. "DESHACER") */
  actionLabel?: string;
}

/** Control de un toast con deshacer: flush() confirma ya, sin esperar el tiempo. */
export interface UndoHandle {
  flush: () => void;
}

interface PendingUndo {
  timer: ReturnType<typeof setTimeout>;
  onCommit: () => void;
  onUndo: () => void;
}

@Injectable({
  providedIn: 'root',
})
export class ToastService {
  private toastIdCounter = 0;
  readonly toasts = signal<Toast[]>([]);
  private pendientes = new Map<number, PendingUndo>();

  show(type: Toast['type'], message: string, duration: number = 3000) {
    const id = this.toastIdCounter++;
    const toast: Toast = { id, type, message, duration };

    this.toasts.update((toasts) => [...toasts, toast]);

    if (duration > 0) {
      setTimeout(() => this.remove(id), duration);
    }
  }

  success(message: string, duration?: number) {
    this.show('success', message, duration);
  }

  error(message: string, duration?: number) {
    this.show('error', message, duration);
  }

  info(message: string, duration?: number) {
    this.show('info', message, duration);
  }

  warning(message: string, duration?: number) {
    this.show('warning', message, duration);
  }

  /**
   * Toast con botón DESHACER. Si el usuario no deshace en `duration` ms (o cierra el toast),
   * se ejecuta onCommit. Si pulsa DESHACER, se ejecuta onUndo y nunca onCommit.
   */
  showUndo(
    message: string,
    opts: { onCommit: () => void; onUndo: () => void; duration?: number; actionLabel?: string },
  ): UndoHandle {
    const id = this.toastIdCounter++;
    const duration = opts.duration ?? 6000;
    this.toasts.update((toasts) => [
      ...toasts,
      { id, type: 'warning', message, duration, actionLabel: opts.actionLabel ?? 'DESHACER' },
    ]);
    const timer = setTimeout(() => this.commit(id), duration);
    this.pendientes.set(id, { timer, onCommit: opts.onCommit, onUndo: opts.onUndo });
    return { flush: () => this.commit(id) };
  }

  /** Click en el botón de acción del toast */
  action(id: number) {
    const p = this.pendientes.get(id);
    if (!p) return;
    clearTimeout(p.timer);
    this.pendientes.delete(id);
    this.toasts.update((toasts) => toasts.filter((t) => t.id !== id));
    p.onUndo();
  }

  /** Cerrar un toast. Si tenía deshacer pendiente, se confirma la acción. */
  remove(id: number) {
    if (this.pendientes.has(id)) {
      this.commit(id);
      return;
    }
    this.toasts.update((toasts) => toasts.filter((t) => t.id !== id));
  }

  private commit(id: number) {
    const p = this.pendientes.get(id);
    if (!p) return;
    clearTimeout(p.timer);
    this.pendientes.delete(id);
    this.toasts.update((toasts) => toasts.filter((t) => t.id !== id));
    p.onCommit();
  }
}
