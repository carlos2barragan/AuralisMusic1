import { AfterViewInit, Component, ElementRef, Input, OnDestroy, ViewChild } from '@angular/core';

/** Fila con scroll horizontal sin barra: flechas circulares a los lados que aparecen al pasar el ratón. */
@Component({
  selector: 'app-scroll-row',
  standalone: true,
  template: `
    <div class="sr">
      @if (canLeft) {
        <button type="button" class="sr-arrow left" [style.top.px]="arrowTop" (click)="scrollBy(-1)" aria-label="Ver anteriores">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" width="18" height="18" aria-hidden="true"><path d="M15 18l-6-6 6-6"/></svg>
        </button>
      }
      <div class="sr-track" #track [attr.aria-label]="label" role="group" (scroll)="update()"><ng-content></ng-content></div>
      @if (canRight) {
        <button type="button" class="sr-arrow right" [style.top.px]="arrowTop" (click)="scrollBy(1)" aria-label="Ver siguientes">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" width="18" height="18" aria-hidden="true"><path d="M9 18l6-6-6-6"/></svg>
        </button>
      }
    </div>
  `,
  styles: [`
    :host { display: block; }
    .sr { position: relative; }
    .sr-track {
      display: flex; gap: 20px; overflow-x: auto; padding: 4px 4px 8px; margin: 0 -4px;
      scroll-snap-type: x proximity; scroll-behavior: smooth; scrollbar-width: none;
    }
    .sr-track::-webkit-scrollbar { display: none; }
    .sr-arrow {
      position: absolute; z-index: 2; transform: translateY(-50%) scale(0.9);
      display: grid; place-items: center; width: 40px; height: 40px; border-radius: 50%;
      background: var(--surface-2); color: var(--ink); border: 1px solid var(--line-strong);
      box-shadow: 0 6px 18px rgba(0, 0, 0, 0.45);
      opacity: 0; transition: opacity 0.18s, transform 0.18s var(--ease), background 0.15s;
    }
    .sr:hover .sr-arrow, .sr:focus-within .sr-arrow { opacity: 1; transform: translateY(-50%); }
    .sr-arrow:hover { background: var(--accent); color: var(--on-accent); border-color: transparent; }
    .sr-arrow.left { left: -14px; }
    .sr-arrow.right { right: -14px; }
    @media (hover: none) { .sr-arrow { display: none; } }
  `]
})
export class ScrollRowComponent implements AfterViewInit, OnDestroy {
  @Input() label = '';
  /** Altura (px) a la que se centran las flechas: mitad de la portada. */
  @Input() arrowTop = 90;
  @ViewChild('track', { static: true }) track!: ElementRef<HTMLElement>;

  canLeft = false;
  canRight = false;
  private ro?: ResizeObserver;
  private mo?: MutationObserver;

  ngAfterViewInit(): void {
    const el = this.track.nativeElement;
    this.ro = new ResizeObserver(() => this.update());
    this.ro.observe(el);
    this.mo = new MutationObserver(() => this.update());
    this.mo.observe(el, { childList: true });
    setTimeout(() => this.update());
  }

  ngOnDestroy(): void { this.ro?.disconnect(); this.mo?.disconnect(); }

  update(): void {
    const el = this.track.nativeElement;
    const left = el.scrollLeft > 4;
    const right = el.scrollLeft + el.clientWidth < el.scrollWidth - 4;
    if (left !== this.canLeft || right !== this.canRight) { this.canLeft = left; this.canRight = right; }
  }

  scrollBy(dir: number): void {
    const el = this.track.nativeElement;
    el.scrollBy({ left: dir * Math.max(200, el.clientWidth * 0.85) });
  }
}
