import { Directive, ElementRef, Input, OnChanges, OnDestroy } from '@angular/core';

/** Anima un número desde su valor anterior hasta el nuevo (~600 ms). Respeta "reducir movimiento". */
@Directive({ selector: '[appCountUp]', standalone: true })
export class CountUpDirective implements OnChanges, OnDestroy {
  @Input('appCountUp') valor = 0;
  @Input() decimales = 0;
  private actual = 0;
  private raf = 0;

  constructor(private el: ElementRef<HTMLElement>) {}

  ngOnChanges(): void {
    cancelAnimationFrame(this.raf);
    const destino = Number(this.valor) || 0;
    const reducir = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reducir || destino === this.actual) { this.pintar(destino); return; }
    const inicio = this.actual, t0 = performance.now(), dur = 600;
    const paso = (t: number) => {
      const p = Math.min((t - t0) / dur, 1);
      const eased = 1 - Math.pow(1 - p, 3);
      this.pintar(inicio + (destino - inicio) * eased);
      if (p < 1) this.raf = requestAnimationFrame(paso); else this.pintar(destino);
    };
    this.raf = requestAnimationFrame(paso);
  }

  private pintar(n: number): void {
    this.actual = n;
    this.el.nativeElement.textContent = n.toLocaleString('es', { minimumFractionDigits: this.decimales, maximumFractionDigits: this.decimales });
  }

  ngOnDestroy(): void { cancelAnimationFrame(this.raf); }
}
