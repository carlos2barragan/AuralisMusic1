import { AsyncPipe } from '@angular/common';
import { Component, EventEmitter, Input, Output } from '@angular/core';
import { Cancion } from '../../models/cancion.model';
import { PreviewService } from '../../services/preview.service';
import { GeometricCoverComponent } from '../geometric-cover/geometric-cover.component';

/** Tarjeta de canción de 180 px: portada cuadrada, título, artista, etiqueta de origen y play al pasar el ratón. */
@Component({
  selector: 'app-track-card',
  standalone: true,
  imports: [GeometricCoverComponent, AsyncPipe],
  template: `
    <article class="tc" [class.on]="playing">
      <button type="button" class="tc-cover" (click)="onPlay()" (mouseenter)="onEnter()" (mouseleave)="onLeave()" [attr.aria-label]="'Reproducir ' + title">
        <app-cover [src]="cover" [seed]="seed" [alt]="''"></app-cover>
        @if (tag) { <span class="tc-tag">{{ tag }}</span> }
        @if (playing) { <span class="tc-eq"><span class="eq3" [class.paused]="!isPlaying" aria-hidden="true"><i></i><i></i><i></i></span></span> }
        <span class="tc-play" aria-hidden="true">
          <svg viewBox="0 0 24 24" fill="currentColor" width="18" height="18"><path d="M8 5v14l11-7z"/></svg>
        </span>
        @if (song && (preview.activeId$ | async) === song._id) {
          <svg class="tc-ring" viewBox="0 0 52 52" aria-hidden="true">
            <circle cx="26" cy="26" r="24" class="ring-bg"/>
            <circle cx="26" cy="26" r="24" class="ring-fg" [style.stroke-dashoffset]="150.8 * (1 - ((preview.progress$ | async) || 0))"/>
          </svg>
        }
      </button>
      <p class="tc-title" [title]="title">{{ title }}</p>
      @if (artistUrl) {
        <a class="tc-artist link" [href]="artistUrl" target="_blank" rel="noopener noreferrer" [title]="'Ver a ' + artist + ' en Audius'">{{ artist }}</a>
      } @else {
        <p class="tc-artist">{{ artist }}</p>
      }
    </article>
  `,
  styles: [`
    :host { display: block; flex: 0 0 180px; width: 180px; scroll-snap-align: start; }
    .tc { display: flex; flex-direction: column; gap: 4px; }
    .tc-cover { position: relative; display: block; width: 180px; height: 180px; border-radius: var(--r-md); overflow: hidden; margin-bottom: 8px; transition: transform 0.2s var(--ease); }
    .tc-cover:hover { transform: translateY(-2px); }
    .tc.on .tc-cover { box-shadow: 0 0 0 2px var(--accent); }
    .tc-tag {
      position: absolute; top: 8px; left: 8px; opacity: 0; transform: translateY(-4px); transition: opacity 0.18s, transform 0.18s var(--ease); padding: 2px 9px; border-radius: var(--r-pill);
      background: rgba(14, 14, 20, 0.78); color: var(--ink); font-size: 11px; font-weight: 600; backdrop-filter: blur(6px);
    }
    .tc-cover:hover .tc-tag, .tc-cover:focus-visible .tc-tag { opacity: 1; transform: none; }
    .tc-ring { position: absolute; right: 5px; bottom: 5px; width: 52px; height: 52px; transform: rotate(-90deg); pointer-events: none; }
    .ring-bg { fill: none; stroke: rgba(255, 255, 255, 0.18); stroke-width: 2.5; }
    .ring-fg { fill: none; stroke: var(--ink); stroke-width: 2.5; stroke-linecap: round; stroke-dasharray: 150.8; }
    .tc-eq { position: absolute; top: 8px; right: 8px; display: grid; place-items: center; width: 26px; height: 26px; border-radius: 50%; background: rgba(14, 14, 20, 0.78); }
    .tc-play {
      position: absolute; right: 10px; bottom: 10px; display: grid; place-items: center; width: 42px; height: 42px; border-radius: 50%;
      background: var(--accent); color: var(--on-accent); box-shadow: var(--glow);
      opacity: 0; transform: translateY(8px); transition: opacity 0.18s, transform 0.18s var(--ease);
    }
    .tc-cover:hover .tc-play, .tc-cover:focus-visible .tc-play { opacity: 1; transform: none; }
    .tc-title { font-weight: 600; font-size: 15px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .tc-artist { font-size: 13px; color: var(--muted); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .tc-artist.link:hover { color: var(--ink); text-decoration: underline; text-underline-offset: 3px; }
    @media (hover: none) { .tc-play { display: none; } }
  `]
})
export class TrackCardComponent {
  @Input() title = '';
  @Input() artist = '';
  @Input() artistUrl = '';
  @Input() cover = '';
  @Input() seed = '';
  @Input() tag = '';
  /** Canción completa: habilita la vista previa al pasar el ratón. */
  @Input() song?: Cancion;
  /** Esta canción es la que está cargada en el reproductor. */
  @Input() playing = false;
  /** El reproductor está en marcha (si no, el ecualizador se congela). */
  @Input() isPlaying = false;
  @Output() play = new EventEmitter<void>();

  constructor(public preview: PreviewService) {}

  onEnter(): void {
    if (this.song && !this.noHover) this.preview.hoverStart(this.song);
  }
  onLeave(): void { this.preview.hoverEnd(); }
  onPlay(): void { this.preview.stop(); this.play.emit(); }

  private get noHover(): boolean {
    return typeof matchMedia !== 'undefined' && matchMedia('(hover: none)').matches;
  }
}
