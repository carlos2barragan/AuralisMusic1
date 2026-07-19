import { DecimalPipe } from '@angular/common';
import { Component, EventEmitter, Input, OnChanges, Output } from '@angular/core';

/**
 * Barra de progreso en forma de onda. Las barras se derivan de la semilla de la canción
 * (forma decorativa estable, no un análisis del audio) y se rellenan con el acento al avanzar.
 */
@Component({
  selector: 'app-waveform',
  standalone: true,
  template: `
    <div class="wf" role="slider" tabindex="0" aria-label="Progreso de la canción"
         [attr.aria-valuemin]="0" [attr.aria-valuemax]="100" [attr.aria-valuenow]="progress | number:'1.0-0'"
         [attr.aria-valuetext]="valueText"
         (click)="onClick($event)" (keydown)="onKey($event)">
      @for (h of bars; track $index) {
        <span class="bar" [class.done]="($index + 0.5) / bars.length * 100 <= progress" [style.height.%]="h"></span>
      }
    </div>
  `,
  styles: [`
    :host { display: block; width: 100%; }
    .wf { display: flex; align-items: center; gap: 2px; height: 32px; cursor: pointer; border-radius: 6px; }
    .bar { flex: 1; min-width: 2px; border-radius: 2px; background: var(--line-strong); transition: background 0.15s; }
    .bar.done { background: var(--accent); }
    .wf:hover .bar:not(.done) { background: var(--faint); }
  `],
  imports: [DecimalPipe]
})
export class WaveformProgressComponent implements OnChanges {
  @Input() seed = '';
  @Input() progress = 0;
  @Input() valueText = '';
  @Input() count = 72;
  /** Fracción 0–1 elegida por el usuario. */
  @Output() seek = new EventEmitter<number>();

  bars: number[] = [];

  ngOnChanges(): void {
    if (this.bars.length === this.count && this.lastSeed === this.seed) return;
    this.lastSeed = this.seed;
    let a = 0;
    for (let i = 0; i < this.seed.length; i++) a = (Math.imul(a, 31) + this.seed.charCodeAt(i)) >>> 0;
    const next = () => { a = (Math.imul(a, 1664525) + 1013904223) >>> 0; return a / 4294967296; };
    this.bars = Array.from({ length: this.count }, (_, i) => {
      const swell = 0.55 + 0.45 * Math.sin((i / this.count) * Math.PI);
      return Math.round(22 + 78 * (0.35 + 0.65 * next()) * swell);
    });
  }
  private lastSeed = '\0';

  onClick(e: MouseEvent): void {
    const r = (e.currentTarget as HTMLElement).getBoundingClientRect();
    this.seek.emit(Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)));
  }

  onKey(e: KeyboardEvent): void {
    const step = e.key === 'ArrowRight' ? 0.03 : e.key === 'ArrowLeft' ? -0.03 : 0;
    if (!step) return;
    e.preventDefault();
    this.seek.emit(Math.max(0, Math.min(1, this.progress / 100 + step)));
  }
}
