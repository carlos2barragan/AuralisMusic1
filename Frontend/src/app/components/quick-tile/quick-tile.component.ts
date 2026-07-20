import { Component, EventEmitter, Input, Output } from '@angular/core';
import { GeometricCoverComponent } from '../geometric-cover/geometric-cover.component';

/** Tarjeta horizontal compacta de "Acceso rápido": portada + nombre + botón de play al pasar el ratón. */
@Component({
  selector: 'app-quick-tile',
  standalone: true,
  imports: [GeometricCoverComponent],
  template: `
    <button type="button" class="qt" [class.on]="playing" (click)="activate.emit()" [attr.aria-label]="label + (hint ? ', ' + hint : '')">
      <span class="qt-cover"><app-cover [src]="cover" [seed]="seed" alt=""></app-cover></span>
      <span class="qt-text">
        <span class="qt-label">{{ label }}</span>
        @if (hint) { <span class="qt-hint">{{ hint }}</span> }
      </span>
      @if (playing) { <span class="eq3" aria-hidden="true"><i></i><i></i><i></i></span> }
      <span class="qt-play" aria-hidden="true">
        <svg viewBox="0 0 24 24" fill="currentColor" width="16" height="16"><path d="M8 5v14l11-7z"/></svg>
      </span>
    </button>
  `,
  styles: [`
    :host { display: block; min-width: 0; }
    .qt {
      position: relative; display: flex; align-items: center; gap: 14px; width: 100%; padding: 8px 14px 8px 8px;
      background: var(--surface-2); border: 1px solid transparent; border-radius: var(--r-md); text-align: left;
      transition: background 0.15s, border-color 0.15s;
    }
    .qt:hover { background: #24232F; }
    .qt.on { border-color: var(--accent); }
    .qt-cover { width: 56px; height: 56px; flex-shrink: 0; border-radius: 12px; overflow: hidden; }
    .qt-text { display: flex; flex-direction: column; min-width: 0; flex: 1; line-height: 1.3; }
    .qt-label { font-weight: 600; font-size: 15px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .qt-hint { font-size: 12px; color: var(--muted); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .qt-play {
      position: absolute; right: 12px; top: 50%; margin-top: -18px;
      display: grid; place-items: center; width: 36px; height: 36px; border-radius: 50%;
      background: var(--accent); color: var(--on-accent); box-shadow: var(--glow);
      opacity: 0; transform: translateX(6px); transition: opacity 0.18s, transform 0.18s var(--ease);
    }
    .qt:hover .qt-text, .qt:focus-visible .qt-text { padding-right: 40px; }
    .qt:hover .qt-play, .qt:focus-visible .qt-play { opacity: 1; transform: none; }
    @media (hover: none) { .qt-play { display: none; } }
  `]
})
export class QuickTileComponent {
  @Input() label = '';
  @Input() hint = '';
  @Input() cover = '';
  @Input() seed = '';
  @Input() playing = false;
  @Output() activate = new EventEmitter<void>();
}
