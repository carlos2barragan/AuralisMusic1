import { Injectable } from '@angular/core';
import { BehaviorSubject } from 'rxjs';

/** Posición de reproducción actual (la publica el reproductor; la usan la letra y el modo karaoke). */
@Injectable({ providedIn: 'root' })
export class PlaybackService {
  private _time = new BehaviorSubject<number>(0);
  time$ = this._time.asObservable();

  set(seconds: number): void { this._time.next(seconds); }
  get time(): number { return this._time.value; }
}
