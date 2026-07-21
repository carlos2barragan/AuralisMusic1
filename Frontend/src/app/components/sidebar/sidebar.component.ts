import { Component, OnInit, OnDestroy } from '@angular/core';

import { RouterModule, Router } from '@angular/router';
import { SongService } from '../../services/song.service';
import { UIStateService } from '../../services/ui-state.service';
import { PlaylistService } from '../../services/playlist.service';
import { AlertService } from '../../services/alert.service';
import { SolicitudService } from '../../services/solicitud.service';
import { AudiusService } from '../../services/audius.service';
import { Cancion } from '../../models/cancion.model';
import { songArtist, songTitle } from '../../utils/song-utils';
import { GeometricCoverComponent } from '../geometric-cover/geometric-cover.component';
import { catchError, of, Subscription } from 'rxjs';

export interface GenreCard {
  name: string;
  slug: string;
  count: number;
}

@Component({
  selector: 'app-sidebar',
  standalone: true,
  imports: [RouterModule, GeometricCoverComponent],
  templateUrl: './sidebar.component.html',
  styleUrls: ['./sidebar.component.css']
})
export class SidebarComponent implements OnInit, OnDestroy {
  isOpen = false;
  collapsed = false;
  playing = false;
  pending = 0;
  tip: Cancion | null = null;
  genres: GenreCard[] = [];
  playlists: any[] = [];

  get isAdmin(): boolean {
    try {
      const u = localStorage.getItem('user');
      return u ? JSON.parse(u)?.rol === 'administrador' : false;
    } catch { return false; }
  }

  private subs = new Subscription();

  constructor(
    private songService: SongService,
    private router: Router,
    private uiState: UIStateService,
    private playlistService: PlaylistService,
    private alert: AlertService,
    private solicitudes: SolicitudService,
    private audius: AudiusService
  ) {}

  ngOnInit(): void {
    this.subs.add(this.uiState.sidebarOpen$.subscribe(v => this.isOpen = v));
    this.subs.add(this.uiState.sidebarCollapsed$.subscribe(v => this.collapsed = v));
    this.subs.add(this.songService.isPlaying$.subscribe(v => this.playing = v));
    this.loadGenres();
    this.loadPlaylists();
    if (this.isAdmin) {
      this.solicitudes.listar('pendiente').pipe(catchError(() => of([]))).subscribe(l => this.pending = Array.isArray(l) ? l.length : 0);
    }
  }

  get tipTitle(): string { return songTitle(this.tip); }
  get tipArtist(): string { return songArtist(this.tip); }

  /** La rana propone una canción de las tendencias de Audius (distinta de la que suena). */
  askFrog(): void {
    if (this.tip) { this.tip = null; return; }
    this.audius.getTrending(15).subscribe(tracks => {
      const pool = tracks.map(t => this.audius.toCancion(t));
      const current = this.songService.currentValue?._id;
      const choices = pool.filter(s => s._id !== current);
      this.tip = choices[Math.floor(Math.random() * choices.length)] || null;
    });
  }

  playTip(): void {
    if (!this.tip) return;
    this.songService.setCurrentSong(this.tip);
    this.songService.setIsPlaying(true);
    this.tip = null;
  }

  toggleCollapsed(): void { this.uiState.toggleCollapsed(); }

  ngOnDestroy(): void {
    this.subs.unsubscribe();
  }

  close(): void { this.uiState.close(); }
  open(): void  { this.uiState.open(); }

  /** Lleva el foco al buscador de la cabecera. */
  focusSearch(): void {
    this.close();
    const input = document.querySelector<HTMLInputElement>('.hs-input');
    input?.focus();
  }

  /** Va al inicio y baja hasta la sección de favoritos. */
  goToFavorites(): void {
    this.close();
    this.router.navigate(['/home']).then(() => {
      setTimeout(() => document.getElementById('favoritos')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 150);
    });
  }

  async createPlaylist(): Promise<void> {
    this.close();
    const nombre = await this.alert.prompt('Nueva playlist', 'Nombre de la playlist');
    if (!nombre) return;
    this.playlistService.createPlaylist({ nombre, canciones: [] }).subscribe({
      next: () => {
        this.alert.notify('success', 'Playlist creada con éxito');
        this.loadPlaylists();
      },
      error: () => this.alert.notify('error', 'No se pudo crear la playlist')
    });
  }

  private loadPlaylists(): void {
    this.playlistService.getPlaylists().pipe(catchError(() => of([]))).subscribe(list => {
      this.playlists = Array.isArray(list) ? list : [];
    });
  }

  goToGenre(genre: GenreCard): void {
    this.router.navigate(['/genre', genre.slug]);
    this.close();
  }

  private loadGenres(): void {
    this.songService.getCanciones().pipe(catchError(() => of([]))).subscribe(songs => {
      const counts = new Map<string, number>();
      songs.forEach((s: any) => {
        if (s.genero) {
          const key = s.genero.toLowerCase().trim();
          counts.set(key, (counts.get(key) || 0) + 1);
        }
      });

      this.genres = [...counts.entries()]
        .sort((a, b) => b[1] - a[1])
        .map(([key, count]) => ({ name: this.titleCase(key), slug: key, count }));
    });
  }

  private titleCase(str: string): string {
    return str.replace(/\b\w/g, c => c.toUpperCase());
  }
}
