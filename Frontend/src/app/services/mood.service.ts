import { Injectable } from '@angular/core';
import { BehaviorSubject } from 'rxjs';

export interface Mood {
  id: string;
  label: string;
  /** Búsqueda de Audius para las recomendaciones; null = tendencias. */
  query: string | null;
  /** Color de acento de toda la app mientras el ánimo está activo. */
  accent: string;
}

export const MOODS: Mood[] = [
  { id: 'para-ti', label: 'Para ti', query: null, accent: '#9C8CFF' },
  { id: 'enfoque', label: 'Enfoque', query: 'lofi focus', accent: '#7FB7C4' },
  { id: 'relax', label: 'Relax', query: 'chill ambient', accent: '#8DB596' },
  { id: 'fiesta', label: 'Fiesta', query: 'dance party', accent: '#FF7A59' },
  { id: 'novedades', label: 'Novedades', query: 'new release', accent: '#F2C894' },
];

const KEY = 'ui.mood';

/** Ánimo elegido: cambia el acento de la app y alimenta Mezcla del día y recomendaciones. */
@Injectable({ providedIn: 'root' })
export class MoodService {
  readonly moods = MOODS;
  private subject = new BehaviorSubject<Mood>(this.load());
  mood$ = this.subject.asObservable();

  constructor() {
    this.apply(this.subject.value);
  }

  get current(): Mood { return this.subject.value; }

  select(id: string): void {
    const m = MOODS.find(x => x.id === id);
    if (!m || m.id === this.subject.value.id) return;
    this.subject.next(m);
    try { localStorage.setItem(KEY, m.id); } catch { /* sin almacenamiento */ }
    this.apply(m);
  }

  private apply(m: Mood): void {
    if (typeof document !== 'undefined') document.documentElement.style.setProperty('--accent', m.accent);
  }

  private load(): Mood {
    try { return MOODS.find(m => m.id === localStorage.getItem(KEY)) || MOODS[0]; } catch { return MOODS[0]; }
  }
}
