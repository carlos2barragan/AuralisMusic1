import { Injectable } from '@angular/core';
import { BehaviorSubject } from 'rxjs';

const KEY_COLLAPSED = 'ui.sidebarCollapsed';
const KEY_PANEL = 'ui.nowPlayingOpen';

@Injectable({ providedIn: 'root' })
export class UIStateService {
  /** Cajón lateral en pantallas pequeñas. */
  private _open = new BehaviorSubject<boolean>(false);
  sidebarOpen$ = this._open.asObservable();

  /** Barra lateral plegada a 72 px (solo iconos). */
  private _collapsed = new BehaviorSubject<boolean>(this.read(KEY_COLLAPSED));
  sidebarCollapsed$ = this._collapsed.asObservable();

  /** Panel derecho "Reproduciendo ahora". */
  private _panel = new BehaviorSubject<boolean>(this.read(KEY_PANEL));
  nowPlayingOpen$ = this._panel.asObservable();

  /** Letra a pantalla completa (modo karaoke). */
  private _karaoke = new BehaviorSubject<boolean>(false);
  karaoke$ = this._karaoke.asObservable();
  setKaraoke(v: boolean): void { this._karaoke.next(v); }
  get karaoke(): boolean { return this._karaoke.value; }

  constructor() {
    this.applyBody();
  }

  toggle(): void { this._open.next(!this._open.value); }
  close(): void  { this._open.next(false); }
  open(): void   { this._open.next(true); }

  toggleCollapsed(): void {
    this._collapsed.next(!this._collapsed.value);
    this.save(KEY_COLLAPSED, this._collapsed.value);
    this.applyBody();
  }

  toggleNowPlaying(): void { this.setNowPlaying(!this._panel.value); }

  setNowPlaying(v: boolean): void {
    this._panel.next(v);
    this.save(KEY_PANEL, v);
    this.applyBody();
  }

  get nowPlayingOpen(): boolean { return this._panel.value; }

  private applyBody(): void {
    if (typeof document === 'undefined') return;
    document.body.classList.toggle('sb-collapsed', this._collapsed.value);
    document.body.classList.toggle('np-open', this._panel.value);
  }

  private read(key: string): boolean {
    try { return localStorage.getItem(key) === '1'; } catch { return false; }
  }

  private save(key: string, v: boolean): void {
    try { localStorage.setItem(key, v ? '1' : '0'); } catch { /* sin almacenamiento */ }
  }
}
