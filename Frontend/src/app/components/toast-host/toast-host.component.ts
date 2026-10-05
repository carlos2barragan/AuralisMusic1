import { Component, OnDestroy } from '@angular/core';
import { Router } from '@angular/router';
import { Subscription } from 'rxjs';
import { NotificationService } from '../../services/notification.service';
import { Notificacion } from '../../utils/notif-utils';

interface Toast { n: Notificacion; id: number }

/** Aviso emergente abajo a la derecha cuando llega una notificación nueva. */
@Component({
  selector: 'app-toast-host',
  standalone: true,
  template: `
    <div class="stack" role="region" aria-label="Avisos nuevos" aria-live="polite">
      @for (t of toasts; track t.id) {
        <div class="toast" role="status">
          <button type="button" class="body" (click)="abrir(t)">
            <span class="dot" aria-hidden="true"></span>
            <span class="txt"><b>{{ t.n.actor }}</b> {{ t.n.texto }}</span>
          </button>
          <button type="button" class="x" (click)="cerrar(t)" aria-label="Cerrar aviso">
            <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M18 6L6 18M6 6l12 12"/></svg>
          </button>
        </div>
      }
    </div>`,
  styles: [`
    .stack { position: fixed; right: 20px; bottom: calc(var(--player-h, 88px) + 16px); z-index: 1200; display: grid; gap: 10px; width: min(360px, calc(100vw - 32px)); pointer-events: none; }
    .toast { pointer-events: auto; display: flex; align-items: stretch; background: var(--surface-2); border: 1px solid var(--line); border-left: 3px solid var(--accent); border-radius: 14px; box-shadow: 0 12px 32px rgba(0,0,0,.45); animation: in .22s cubic-bezier(.2,.8,.2,1); }
    .body { flex: 1; display: flex; gap: 10px; align-items: flex-start; text-align: left; background: none; border: 0; color: var(--ink); font: 14px/1.4 Inter, sans-serif; padding: 12px 8px 12px 14px; cursor: pointer; border-radius: 14px 0 0 14px; }
    .dot { flex: none; width: 8px; height: 8px; margin-top: 6px; border-radius: 50%; background: var(--accent); }
    .txt { display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }
    .x { flex: none; width: 40px; background: none; border: 0; color: var(--muted); cursor: pointer; border-radius: 0 14px 14px 0; }
    .x:hover { color: var(--ink); }
    .body:focus-visible, .x:focus-visible { outline: 2px solid var(--accent); outline-offset: -2px; }
    @keyframes in { from { opacity: 0; transform: translateY(10px); } }
    @media (max-width: 760px) { .stack { right: 16px; bottom: calc(var(--player-h, 132px) + 12px); } }
    @media (prefers-reduced-motion: reduce) { .toast { animation: none; } }
  `],
})
export class ToastHostComponent implements OnDestroy {
  toasts: Toast[] = [];
  private seq = 0;
  private sub: Subscription;

  constructor(notis: NotificationService, private router: Router) {
    this.sub = notis.nueva$.subscribe(n => {
      const t = { n, id: ++this.seq };
      this.toasts = [...this.toasts, t].slice(-3);
      setTimeout(() => this.cerrar(t), 6000);
    });
  }

  cerrar(t: Toast): void { this.toasts = this.toasts.filter(x => x.id !== t.id); }
  abrir(t: Toast): void { this.cerrar(t); this.router.navigate(['/notificaciones']); }
  ngOnDestroy(): void { this.sub.unsubscribe(); }
}
