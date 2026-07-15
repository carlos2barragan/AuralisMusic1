import { Component, Input, OnChanges } from '@angular/core';

interface Shape { d: string; fill: string; transform?: string }

const PALETTE = ['#1F2A44', '#E8735A', '#F2C894', '#8DB596', '#B9A7D9', '#2F6F73'];

/** Hash FNV-1a + PRNG mulberry32: misma semilla, misma portada. */
function rng(seed: string): () => number {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) { h ^= seed.charCodeAt(i); h = Math.imul(h, 16777619); }
  let a = h >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Portada de canción/playlist. Muestra la imagen si existe y carga;
 * si no, genera una composición geométrica estilo Bauhaus a partir de la semilla.
 */
@Component({
  selector: 'app-cover',
  standalone: true,
  template: `
    <svg class="geo" viewBox="0 0 100 100" preserveAspectRatio="xMidYMid slice" role="img" [attr.aria-label]="alt || 'Portada generada'">
      @for (s of shapes; track $index) {
        <path [attr.d]="s.d" [attr.fill]="s.fill" [attr.transform]="s.transform" />
      }
    </svg>
    @if (src && !broken) {
      <img class="img" [class.in]="loaded" [src]="src" [alt]="alt" loading="lazy" (load)="loaded = true" (error)="broken = true" />
    }
  `,
  styles: [`
    :host { position: relative; display: block; width: 100%; height: 100%; overflow: hidden; border-radius: inherit; background: var(--surface-2); }
    .img, .geo { position: absolute; inset: 0; display: block; width: 100%; height: 100%; object-fit: cover; }
    /* La portada geométrica queda debajo: si la imagen tarda o falla, no se ve un hueco vacío. */
    .img { opacity: 0; transition: opacity 0.2s; }
    .img.in { opacity: 1; }
  `]
})
export class GeometricCoverComponent implements OnChanges {
  @Input() src = '';
  @Input() seed = '';
  @Input() alt = '';

  broken = false;
  loaded = false;
  shapes: Shape[] = [];

  ngOnChanges(): void {
    this.broken = false;
    this.loaded = false;
    this.shapes = this.build(this.seed || 'auralis');
  }

  private build(seed: string): Shape[] {
    const rand = rng(seed);
    const pick = (not: string[]) => {
      const pool = PALETTE.filter(c => !not.includes(c));
      return pool[Math.floor(rand() * pool.length)];
    };
    const out: Shape[] = [];
    for (let row = 0; row < 2; row++) {
      for (let col = 0; col < 2; col++) {
        const ox = col * 50, oy = row * 50, cx = ox + 25, cy = oy + 25;
        const bg = pick([]);
        const fg = pick([bg]);
        out.push({ d: `M${ox} ${oy}h50v50h-50z`, fill: bg });
        const rot = `rotate(${Math.floor(rand() * 4) * 90} ${cx} ${cy})`;
        switch (Math.floor(rand() * 5)) {
          case 0: out.push({ d: `M${cx - 20} ${cy}a20 20 0 1 0 40 0a20 20 0 1 0 -40 0z`, fill: fg }); break;
          case 1: out.push({ d: `M${ox} ${oy + 50}A25 25 0 0 1 ${ox + 50} ${oy + 50}z`, fill: fg, transform: rot }); break;
          case 2: out.push({ d: `M${ox} ${oy}h50A50 50 0 0 1 ${ox} ${oy + 50}z`, fill: fg, transform: rot }); break;
          case 3: out.push({ d: `M${ox + 10} ${oy + 10}h30v30h-30z`, fill: fg }); break;
          default: out.push({ d: `M${ox} ${oy + 25}A25 25 0 0 1 ${ox + 50} ${oy + 25}A25 25 0 0 1 ${ox} ${oy + 25}z`, fill: fg, transform: rot });
        }
      }
    }
    return out;
  }
}
