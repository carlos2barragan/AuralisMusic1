import { Injectable } from '@angular/core';
import { Cancion } from '../models/cancion.model';

interface Entry { id: string; title: string; artist: string; genre: string; cover: string; ts: number; sec: number }

export interface WeekSummary {
  minutes: number;
  topArtist: { name: string; minutes: number } | null;
  topSong: { id: string; title: string; artist: string; cover: string; plays: number } | null;
  topGenre: { name: string; minutes: number } | null;
}

const KEY = 'listeningLog';
const WEEK = 7 * 24 * 3600 * 1000;
const KEEP = 30 * 24 * 3600 * 1000;

/** Historial de escucha en este navegador: alimenta "Tu semana en sonido". */
@Injectable({ providedIn: 'root' })
export class ListeningLogService {
  /** Registra lo escuchado de una canción; ignora tramos de menos de 5 s. */
  log(song: Cancion | null, seconds: number, now = Date.now()): void {
    if (!song?._id || seconds < 5) return;
    const entry: Entry = {
      id: song._id,
      title: song.titulo?.trim() || song.album?.trim() || 'Sin título',
      artist: song.cantante?.cantante || 'Artista desconocido',
      genre: song.genero || '',
      cover: song.imagen || '',
      ts: now,
      sec: Math.round(Math.min(seconds, 3600)),
    };
    const list = this.read().filter(e => now - e.ts < KEEP);
    list.push(entry);
    try { localStorage.setItem(KEY, JSON.stringify(list.slice(-500))); } catch { /* sin almacenamiento */ }
  }

  week(now = Date.now()): WeekSummary {
    const entries = this.read().filter(e => now - e.ts < WEEK);
    const total = entries.reduce((n, e) => n + e.sec, 0);
    const top = (key: (e: Entry) => string) => {
      const m = new Map<string, number>();
      entries.forEach(e => { const k = key(e); if (k) m.set(k, (m.get(k) || 0) + e.sec); });
      const best = [...m.entries()].sort((a, b) => b[1] - a[1])[0];
      return best ? { name: best[0], minutes: Math.max(1, Math.round(best[1] / 60)) } : null;
    };
    const plays = new Map<string, { e: Entry; n: number }>();
    entries.forEach(e => { const p = plays.get(e.id); if (p) p.n++; else plays.set(e.id, { e, n: 1 }); });
    const song = [...plays.values()].sort((a, b) => b.n - a.n)[0];
    return {
      minutes: Math.round(total / 60),
      topArtist: top(e => e.artist),
      topSong: song ? { id: song.e.id, title: song.e.title, artist: song.e.artist, cover: song.e.cover, plays: song.n } : null,
      topGenre: top(e => e.genre),
    };
  }

  private read(): Entry[] {
    try {
      const raw = JSON.parse(localStorage.getItem(KEY) || '[]');
      return Array.isArray(raw) ? raw : [];
    } catch { return []; }
  }
}
