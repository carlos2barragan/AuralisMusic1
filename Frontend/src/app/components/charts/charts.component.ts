import { Component, Input } from '@angular/core';

/** Mini gráfica de línea sin ejes para las tarjetas de métricas. */
@Component({
  selector: 'app-sparkline',
  standalone: true,
  template: `
    <svg [attr.viewBox]="'0 0 ' + w + ' ' + h" preserveAspectRatio="none" role="img" [attr.aria-label]="label">
      @if (area) { <path [attr.d]="area" [attr.fill]="color" opacity=".14"/> }
      @if (line) { <path [attr.d]="line" fill="none" [attr.stroke]="color" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" vector-effect="non-scaling-stroke"/> }
      @else { <line x1="0" [attr.y1]="h - 2" [attr.x2]="w" [attr.y2]="h - 2" stroke="var(--line)" stroke-width="2" stroke-dasharray="3 4" vector-effect="non-scaling-stroke"/> }
    </svg>`,
  styles: [`:host { display: block; } svg { display: block; width: 100%; height: 36px; overflow: visible; }`],
})
export class SparklineComponent {
  @Input() color = '#9C8CFF';
  @Input() label = 'Tendencia';
  w = 100; h = 30; line = ''; area = '';
  @Input() set data(v: number[] | null | undefined) {
    const d = (v ?? []).filter(n => Number.isFinite(n));
    if (d.length < 2 || d.every(n => n === 0)) { this.line = ''; this.area = ''; return; }
    const max = Math.max(...d), min = Math.min(...d), span = max - min || 1;
    const pts = d.map((n, i) => [(i / (d.length - 1)) * this.w, this.h - 3 - ((n - min) / span) * (this.h - 6)]);
    this.line = pts.map((p, i) => `${i ? 'L' : 'M'}${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join(' ');
    this.area = `${this.line} L${this.w} ${this.h} L0 ${this.h} Z`;
  }
}

export interface Punto { etiqueta: string; a: number; b: number }

/** Gráfica de dos líneas con ejes, cuadrícula y tooltip accesible. */
