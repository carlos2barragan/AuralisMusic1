import { Injectable } from '@angular/core';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { timer } from 'rxjs';
import { catchError, filter, switchMap } from 'rxjs/operators';
import { of } from 'rxjs';
import { environment } from '../../environments/environment';
import { AuthService } from './auth.service';
import { SongService } from './song.service';
import { songArtist, songTitle, coverUrl } from '../utils/song-utils';

/** Latido cada 20 s: le dice al servidor que sigues en línea y qué estás escuchando (solo lo ve el panel de administración). */
@Injectable({ providedIn: 'root' })
export class PresenceService {
  private escuchando = false;

  constructor(private http: HttpClient, private auth: AuthService, private songs: SongService) {
    this.songs.isPlaying$.subscribe(p => (this.escuchando = p));
    timer(2_000, 20_000).pipe(
      filter(() => this.auth.isLogged() && !document.hidden),
      switchMap(() => this.enviar()),
    ).subscribe();
  }

  private enviar() {
    const c: any = this.songs.currentValue;
    const cancion = c ? {
      id: c._id || '', titulo: songTitle(c), cantante: songArtist(c),
      imagen: c.fuente === 'audius' ? coverUrl(c) || '' : c.imagen || '', fuente: c.fuente === 'audius' ? 'audius' : 'auralis',
    } : null;
    return this.http.post(`${environment.apiUrl}/Api/presencia`, { escuchando: this.escuchando, cancion }, {
      headers: new HttpHeaders({ Authorization: `Bearer ${this.auth.getToken() || ''}` }),
    }).pipe(catchError(() => of(null)));
  }
}
