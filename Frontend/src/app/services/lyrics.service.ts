import { Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable, of } from 'rxjs';
import { catchError, map, shareReplay } from 'rxjs/operators';
import { Cancion } from '../models/cancion.model';

export interface LyricLine { t: number; text: string }
export interface Lyrics { synced: LyricLine[]; plain: string }

const API = 'https://lrclib.net/api/get';

/** Convierte el formato LRC ("[mm:ss.xx] texto") en líneas con tiempo en segundos. */
export function parseLrc(lrc: string | null | undefined): LyricLine[] {
  if (!lrc) return [];
  const out: LyricLine[] = [];
  for (const raw of lrc.split(/\r?\n/)) {
    const m = /^\[(\d+):(\d+(?:\.\d+)?)\]\s?(.*)$/.exec(raw.trim());
    if (m) out.push({ t: Number(m[1]) * 60 + Number(m[2]), text: m[3].trim() });
  }
  return out.sort((a, b) => a.t - b.t);
}

/** Índice de la línea activa para un instante (-1 si aún no empieza). */
export function activeLine(lines: LyricLine[], time: number): number {
  let idx = -1;
  for (let i = 0; i < lines.length; i++) { if (lines[i].t <= time) idx = i; else break; }
  return idx;
}

/**
 * Letras desde LRCLIB (https://lrclib.net). Solo se envían título y artista de la canción.
 * Si no hay letra devuelve null.
 */
@Injectable({ providedIn: 'root' })
export class LyricsService {
  private cache = new Map<string, Observable<Lyrics | null>>();

  constructor(private http: HttpClient) {}

  get(song: Cancion | null): Observable<Lyrics | null> {
    const title = song?.titulo?.trim();
    const artist = song?.cantante?.cantante?.trim();
    if (!song?._id || !title || !artist) return of(null);
    let hit = this.cache.get(song._id);
    if (!hit) {
      let params = new HttpParams().set('track_name', title).set('artist_name', artist);
      if (song.duracion) params = params.set('duration', String(Math.round(song.duracion)));
      hit = this.http.get<any>(API, { params }).pipe(
        map(r => {
          if (!r || r.instrumental) return null;
          const synced = parseLrc(r.syncedLyrics);
          const plain: string = r.plainLyrics || '';
          return synced.length || plain ? { synced, plain } : null;
        }),
        catchError(() => of(null)),
        shareReplay(1)
      );
      this.cache.set(song._id, hit);
    }
    return hit;
  }
}
