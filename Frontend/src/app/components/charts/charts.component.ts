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
@Component({
  selector: 'app-line-chart',
  standalone: true,
  template: `
    <div class="legend">
      <span><i [style.background]="colorA"></i>{{ nombreA }}</span>
      <span><i [style.background]="colorB"></i>{{ nombreB }}</span>
    </div>
    <div class="wrap" (mouseleave)="hover = -1">
      <svg [attr.viewBox]="'0 0 ' + W + ' ' + H" role="img" [attr.aria-label]="resumen" (mousemove)="mover($event)">
        @for (t of ticks; track t.y) {
          <line [attr.x1]="L" [attr.x2]="W - R" [attr.y1]="t.y" [attr.y2]="t.y" stroke="var(--line)" stroke-width="1"/>
          <text [attr.x]="L - 8" [attr.y]="t.y + 4" text-anchor="end" class="ax">{{ t.v }}</text>
        }
        @for (x of xs; track x.i) { <text [attr.x]="x.x" [attr.y]="H - 8" text-anchor="middle" class="ax">{{ x.t }}</text> }
        @if (pathB) { <path [attr.d]="pathB" fill="none" [attr.stroke]="colorB" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/> }
        @if (pathA) { <path [attr.d]="pathA" fill="none" [attr.stroke]="colorA" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/> }
        @if (hover >= 0) {
          <line [attr.x1]="px(hover)" [attr.x2]="px(hover)" [attr.y1]="T" [attr.y2]="H - B" stroke="var(--faint)" stroke-dasharray="3 3"/>
          <circle [attr.cx]="px(hover)" [attr.cy]="py(puntos[hover].a)" r="4" [attr.fill]="colorA"/>
          <circle [attr.cx]="px(hover)" [attr.cy]="py(puntos[hover].b)" r="4" [attr.fill]="colorB"/>
        }
      </svg>
      @if (hover >= 0) {
        <div class="tip" [style.left.%]="(px(hover) / W) * 100">
          <b>{{ puntos[hover].etiqueta }}</b>
          <span><i [style.background]="colorA"></i>{{ nombreA }}: {{ puntos[hover].a }}</span>
          <span><i [style.background]="colorB"></i>{{ nombreB }}: {{ puntos[hover].b }}</span>
        </div>
      }
    </div>
    <div class="sr-only">
      <table>
        <caption>{{ resumen }}</caption>
        <thead><tr><th>Día</th><th>{{ nombreA }}</th><th>{{ nombreB }}</th></tr></thead>
        <tbody>@for (p of puntos; track p.etiqueta) { <tr><td>{{ p.etiqueta }}</td><td>{{ p.a }}</td><td>{{ p.b }}</td></tr> }</tbody>
      </table>
    </div>`,
  styles: [`
    :host { display: block; position: relative; }
    .legend { display: flex; gap: 18px; margin-bottom: 8px; font-size: 13px; color: var(--muted); }
    .legend i, .tip i { display: inline-block; width: 10px; height: 10px; border-radius: 3px; margin-right: 6px; }
    .wrap { position: relative; }
    svg { display: block; width: 100%; height: auto; }
    .ax { fill: var(--faint); font: 11px Inter, sans-serif; }
    .tip { position: absolute; top: 0; transform: translateX(-50%); pointer-events: none; background: var(--surface-2); border: 1px solid var(--line); border-radius: 10px; padding: 8px 10px; font-size: 12px; display: grid; gap: 2px; white-space: nowrap; box-shadow: 0 8px 24px rgba(0,0,0,.4); }
    .tip b { font-family: var(--font-display); }
    .sr-only { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }
  `],
})
export class LineChartComponent {
  @Input() nombreA = 'Usuarios activos';
  @Input() nombreB = 'Reproducciones';
  @Input() colorA = '#9C8CFF';
  @Input() colorB = '#6EE7B7';
  W = 720; H = 260; L = 40; R = 12; T = 14; B = 28;
  puntos: Punto[] = []; hover = -1; pathA = ''; pathB = ''; ticks: { y: number; v: number }[] = []; xs: { i: number; x: number; t: string }[] = [];
  resumen = '';
  private max = 1;

  @Input() set datos(v: { fecha: string; usuariosActivos: number; reproducciones: number }[] | null) {
    const d = v ?? [];
    this.puntos = d.map(p => ({ etiqueta: this.corta(p.fecha), a: p.usuariosActivos, b: p.reproducciones }));
    const m = Math.max(1, ...this.puntos.flatMap(p => [p.a, p.b]));
    const paso = Math.pow(10, Math.floor(Math.log10(m)));
    this.max = Math.ceil(m / paso) * paso || 1;
    this.ticks = [0, 0.5, 1].map(f => ({ v: Math.round(this.max * f), y: this.py(this.max * f) }));
    this.pathA = this.trazo(this.puntos.map(p => p.a));
    this.pathB = this.trazo(this.puntos.map(p => p.b));
    const cada = Math.max(1, Math.ceil(this.puntos.length / 6));
    this.xs = this.puntos.map((p, i) => ({ i, x: this.px(i), t: p.etiqueta })).filter(x => x.i % cada === 0 || x.i === this.puntos.length - 1);
    const tot = (k: 'a' | 'b') => this.puntos.reduce((s, p) => s + p[k], 0);
    this.resumen = `${this.nombreA} y ${this.nombreB} de los últimos ${this.puntos.length} días. Total de reproducciones: ${tot('b')}.`;
  }

  px(i: number): number { const n = Math.max(this.puntos.length - 1, 1); return this.L + (i / n) * (this.W - this.L - this.R); }
  py(v: number): number { return this.T + (1 - v / this.max) * (this.H - this.T - this.B); }
  private trazo(vals: number[]): string { return vals.length ? vals.map((v, i) => `${i ? 'L' : 'M'}${this.px(i).toFixed(1)} ${this.py(v).toFixed(1)}`).join(' ') : ''; }
  private corta(f: string): string { const [, m, d] = f.split('-'); return `${+d}/${+m}`; }

  mover(e: MouseEvent): void {
    const r = (e.currentTarget as SVGElement).getBoundingClientRect();
    const x = ((e.clientX - r.left) / r.width) * this.W;
    const n = Math.max(this.puntos.length - 1, 1);
    this.hover = this.puntos.length ? Math.min(Math.max(Math.round(((x - this.L) / (this.W - this.L - this.R)) * n), 0), this.puntos.length - 1) : -1;
  }
}

/** Barras horizontales (géneros más escuchados). */
@Component({
  selector: 'app-hbars',
  standalone: true,
  template: `
    @for (it of items; track it.nombre) {
      <div class="row">
        <span class="name">{{ it.nombre }}</span>
        <span class="track"><span class="bar" [style.width.%]="(it.valor / max) * 100" [style.background]="color"></span></span>
        <span class="val">{{ it.valor }}</span>
      </div>
    }`,
  styles: [`
    .row { display: grid; grid-template-columns: minmax(70px, 120px) 1fr 44px; align-items: center; gap: 12px; padding: 7px 0; font-size: 14px; }
    .name { color: var(--ink); text-transform: capitalize; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .track { height: 10px; border-radius: 6px; background: var(--surface-2); overflow: hidden; }
    .bar { display: block; height: 100%; border-radius: 6px; transition: width .6s cubic-bezier(.2,.8,.2,1); }
    .val { text-align: right; color: var(--muted); font-variant-numeric: tabular-nums; }
    @media (prefers-reduced-motion: reduce) { .bar { transition: none; } }
  `],
})
export class HBarsComponent {
  @Input() color = '#9C8CFF';
  items: { nombre: string; valor: number }[] = [];
  max = 1;
  @Input() set datos(v: { nombre: string; reproducciones: number }[] | null) {
    this.items = (v ?? []).map(x => ({ nombre: x.nombre, valor: x.reproducciones }));
    this.max = Math.max(1, ...this.items.map(i => i.valor));
  }
}
