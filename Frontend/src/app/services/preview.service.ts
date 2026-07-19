import { Injectable } from '@angular/core';
import { Howl } from 'howler';
import { BehaviorSubject } from 'rxjs';
import { Cancion } from '../models/cancion.model';

const DELAY_MS = 1000;
const LENGTH_MS = 10000;

/** Vista previa al pasar el ratón: tras 1 s suenan 10 s de la canción a bajo volumen. */
@Injectable({ providedIn: 'root' })
export class PreviewService {
  private _active = new BehaviorSubject<string>('');
  activeId$ = this._active.asObservable();
  private _progress = new BehaviorSubject<number>(0);
  progress$ = this._progress.asObservable();

  private sound: Howl | null = null;
  private delay: any;
  private tick: any;

  hoverStart(song: Cancion): void {
    this.stop();
    if (!song?.fileUrl || !song._id) return;
    this.delay = setTimeout(() => this.start(song), DELAY_MS);
  }

  hoverEnd(): void { this.stop(); }

  stop(): void {
    clearTimeout(this.delay);
    clearInterval(this.tick);
    if (this.sound) { this.sound.unload(); this.sound = null; }
    if (this._active.value) this._active.next('');
    this._progress.next(0);
  }

  private start(song: Cancion): void {
    const audius = song.fuente === 'audius';
    this.sound = new Howl({
      src: [song.fileUrl],
      ...(audius ? { format: ['mp3'] } : {}),
      html5: true,
      volume: 0.25,
      onplay: () => {
        const t0 = Date.now();
        this._active.next(song._id);
        this.tick = setInterval(() => {
          const p = Math.min(1, (Date.now() - t0) / LENGTH_MS);
          this._progress.next(p);
          if (p >= 1) this.stop();
        }, 100);
      },
      onloaderror: () => this.stop(),
      onplayerror: () => this.stop(),
    });
    this.sound.play();
  }
}
