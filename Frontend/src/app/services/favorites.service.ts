import { Injectable } from '@angular/core';
import { BehaviorSubject } from 'rxjs';
import { Cancion } from '../models/cancion.model';

const KEY = 'favorites';

/** Canciones favoritas del usuario, guardadas en este navegador. */
@Injectable({ providedIn: 'root' })
export class FavoritesService {
  private subject = new BehaviorSubject<Cancion[]>(this.load());
  favorites$ = this.subject.asObservable();

  get list(): Cancion[] { return this.subject.value; }

  has(id: string | undefined | null): boolean {
    return !!id && this.subject.value.some(s => s._id === id);
  }

  toggle(song: Cancion): void {
    if (!song?._id) return;
    const next = this.has(song._id)
      ? this.subject.value.filter(s => s._id !== song._id)
      : [song, ...this.subject.value].slice(0, 200);
    this.subject.next(next);
    try { localStorage.setItem(KEY, JSON.stringify(next)); } catch { /* sin almacenamiento */ }
  }

  private load(): Cancion[] {
    try {
      const raw = JSON.parse(localStorage.getItem(KEY) || '[]');
      return Array.isArray(raw) ? raw : [];
    } catch { return []; }
  }
}
