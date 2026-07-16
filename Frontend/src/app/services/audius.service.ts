import { Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable, of } from 'rxjs';
import { catchError, map } from 'rxjs/operators';
import { Cancion } from '../models/cancion.model';

export const AUDIUS_API = 'https://api.audius.co/v1';
export const AUDIUS_SITE = 'https://audius.co';
/** Identifica a Auralis ante Audius (recomendado por su API; no requiere clave). */
export const AUDIUS_APP_NAME = 'AuralisMusic';

export type AudiusTrendingTime = 'week' | 'month' | 'year' | 'allTime';

export interface AudiusArtist {
  id: string;
  name: string;
  handle: string;
  /** Perfil del artista en audius.co (crédito). */
  profileUrl: string;
  avatar: string;
}

export interface AudiusTrack {
  id: string;
  title: string;
  genre: string;
  durationSec: number;
  playCount: number;
  artworkUrl: string;
  /** Página de la canción en audius.co. */
  trackUrl: string;
  /** URL de reproducción de la canción completa. */
  streamUrl: string;
  artist: AudiusArtist;
}

interface RawImage { [size: string]: string | string[] | undefined }

interface RawTrack {
  id?: string;
  title?: string;
  genre?: string;
  duration?: number;
  play_count?: number;
  is_streamable?: boolean;
  permalink?: string;
  artwork?: RawImage | null;
  user?: {
    id?: string;
    name?: string;
    handle?: string;
    profile_picture?: RawImage | null;
  } | null;
}

interface RawResponse { data?: RawTrack[] }

/**
 * Cliente mínimo de la API REST pública de Audius (https://docs.audius.org):
 * tendencias, búsqueda y URL de stream. No envía credenciales del usuario.
 * Ante cualquier error de red devuelve listas vacías para que la interfaz se degrade sin romperse.
 */
@Injectable({ providedIn: 'root' })
export class AudiusService {
  constructor(private http: HttpClient) {}

  getTrending(limit = 10, time: AudiusTrendingTime = 'week'): Observable<AudiusTrack[]> {
    const params = this.baseParams().set('limit', String(limit)).set('time', time);
    return this.fetchTracks(`${AUDIUS_API}/tracks/trending`, params);
  }

  searchTracks(query: string, limit = 5): Observable<AudiusTrack[]> {
    const q = query.trim();
    if (!q) return of([]);
    const params = this.baseParams().set('query', q).set('limit', String(limit));
    return this.fetchTracks(`${AUDIUS_API}/tracks/search`, params);
  }

  /** Endpoint de stream: responde con una redirección al audio completo. */
  getStreamUrl(trackId: string): string {
    return `${AUDIUS_API}/tracks/${encodeURIComponent(trackId)}/stream?app_name=${AUDIUS_APP_NAME}`;
  }

  /** Convierte un track de Audius al modelo de canción que entiende el reproductor. */
  toCancion(track: AudiusTrack): Cancion {
    return {
      _id: `audius:${track.id}`,
      titulo: track.title,
      cantante: { _id: '', cantante: track.artist.name, avatar: track.artist.avatar },
      album: '',
      genero: track.genre,
      imagen: track.artworkUrl,
      fileUrl: track.streamUrl,
      plays: track.playCount,
      duracion: track.durationSec,
      fuente: 'audius',
      audius: {
        artistName: track.artist.name,
        artistUrl: track.artist.profileUrl,
        trackUrl: track.trackUrl,
      },
    };
  }

  private baseParams(): HttpParams {
    return new HttpParams().set('app_name', AUDIUS_APP_NAME);
  }

  private fetchTracks(url: string, params: HttpParams): Observable<AudiusTrack[]> {
    return this.http.get<RawResponse>(url, { params }).pipe(
      map(res => (res?.data ?? [])
        .filter(raw => raw.is_streamable !== false)
        .map(raw => this.mapTrack(raw))
        .filter((t): t is AudiusTrack => t !== null)),
      catchError(() => of([]))
    );
  }

  private mapTrack(raw: RawTrack): AudiusTrack | null {
    const handle = raw.user?.handle;
    if (!raw.id || !raw.title || !handle) return null;

    const profileUrl = `${AUDIUS_SITE}/${handle}`;
    return {
      id: raw.id,
      title: raw.title,
      genre: raw.genre ?? '',
      durationSec: raw.duration ?? 0,
      playCount: raw.play_count ?? 0,
      artworkUrl: this.pickImage(raw.artwork),
      trackUrl: raw.permalink ? `${AUDIUS_SITE}${raw.permalink}` : profileUrl,
      streamUrl: this.getStreamUrl(raw.id),
      artist: {
        id: raw.user?.id ?? '',
        name: raw.user?.name || handle,
        handle,
        profileUrl,
        avatar: this.pickImage(raw.user?.profile_picture),
      },
    };
  }

  private pickImage(img?: RawImage | null): string {
    const url = img?.['480x480'] ?? img?.['150x150'] ?? img?.['1000x1000'];
    return typeof url === 'string' ? url : '';
  }
}
