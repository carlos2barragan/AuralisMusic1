import { Component, OnDestroy, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router, RouterModule } from '@angular/router';
import { Subscription, catchError, of } from 'rxjs';
import { HeaderComponent } from '../../components/header/header.component';
import { SidebarComponent } from '../../components/sidebar/sidebar.component';
import { TrackCardComponent } from '../../components/track-card/track-card.component';
import { QuickTileComponent } from '../../components/quick-tile/quick-tile.component';
import { GeometricCoverComponent } from '../../components/geometric-cover/geometric-cover.component';
import { ScrollRowComponent } from '../../components/scroll-row/scroll-row.component';
import { SongService } from '../../services/song.service';
import { SpotifyService } from '../../services/spotify.service';
import { AudiusService, AudiusTrack } from '../../services/audius.service';
import { PlaylistService } from '../../services/playlist.service';
import { FavoritesService } from '../../services/favorites.service';
import { AlertService } from '../../services/alert.service';
import { MoodService, Mood } from '../../services/mood.service';
import { ArtistService } from '../../services/artist.service';
import { FollowService } from '../../services/follow.service';
import { ListeningLogService, WeekSummary } from '../../services/listening-log.service';
import { Cancion } from '../../models/cancion.model';
import { coverUrl, songArtist, songSeed, songTitle } from '../../utils/song-utils';

export interface QuickItem { key: string; label: string; hint: string; cover: string; seed: string; playing: boolean; run: () => void }
export interface ArtistItem { name: string; avatar: string; seed: string; href: string; external: boolean; id?: string }
export interface LocalArtist { id: string; name: string; avatar: string; genre: string }

@Component({
  selector: 'app-home',
  standalone: true,
  imports: [
    CommonModule,
    RouterModule,
    HeaderComponent,
    SidebarComponent,
    TrackCardComponent,
    QuickTileComponent,
    GeometricCoverComponent,
    ScrollRowComponent,
  ],
  templateUrl: './home.component.html',
  styleUrls: ['./home.component.css']
})
export class HomeComponent implements OnInit, OnDestroy {
  mood: Mood;

  currentId = '';
  isPlaying = false;

  mostPlayedSongs: Cancion[] = [];
  recentSongs: Cancion[] = [];
  recentlyPlayed: Cancion[] = [];
  playlists: any[] = [];

  /** Tendencias de Audius (siempre) y fila activa según el ánimo elegido. */
  trending: Cancion[] = [];
  private trendingTracks: AudiusTrack[] = [];
  rowSongs: Cancion[] = [];
  rowLoading = true;
  trendingLoaded = false;

  quickItems: QuickItem[] = [];
  mix: Cancion[] = [];
  forYou: Cancion[] = [];
  artists: ArtistItem[] = [];
  localArtists: LocalArtist[] = [];
  week: WeekSummary = { minutes: 0, topArtist: null, topSong: null, topGenre: null };
  listenedArtists: any[] = [];

  spotifyImages   = new Map<string, string>();
  spotifyLinks    = new Map<string, string>();
  spotifyPreviews = new Map<string, string>();
  artistImages    = new Map<string, string>();
  artistLinks     = new Map<string, string>();

  readonly skeletons = [1, 2, 3, 4, 5, 6];
  readonly bars = Array.from({ length: 24 }, (_, i) => i);

  private subs = new Subscription();
  private moodToken = 0;

  constructor(
    private songService: SongService,
    private spotifyService: SpotifyService,
    private audius: AudiusService,
    private playlistService: PlaylistService,
    private favorites: FavoritesService,
    private alert: AlertService,
    private router: Router,
    public moodService: MoodService,
    private artistService: ArtistService,
    public follows: FollowService,
    private listenLog: ListeningLogService
  ) {
    this.mood = moodService.current;
  }

  get moods(): Mood[] { return this.moodService.moods; }

  ngOnInit() {
    this.subs.add(this.songService.currentSong$.subscribe(s => {
      this.currentId = s?._id || '';
      this.buildQuick();
      // El reproductor guarda historial y escucha cuando empieza a sonar (tras cargar el audio).
      if (s) setTimeout(() => { this.loadRecentlyPlayed(); this.week = this.listenLog.week(); }, 2500);
    }));
    this.subs.add(this.songService.isPlaying$.subscribe(v => this.isPlaying = v));
    this.subs.add(this.favorites.favorites$.subscribe(() => this.buildQuick()));
    this.subs.add(this.moodService.mood$.subscribe(m => { this.mood = m; this.loadMoodRow(); }));

    this.audius.getTrending(20).subscribe(tracks => {
      this.trendingTracks = tracks;
      this.trending = tracks.map(t => this.audius.toCancion(t));
      this.trendingLoaded = true;
      if (this.mood.query === null) { this.rowSongs = this.trending; this.rowLoading = false; }
      this.rebuildDerived();
    });
    this.songService.getMostPlayedSongs().pipe(catchError(() => of([] as Cancion[]))).subscribe(songs => {
      this.mostPlayedSongs = songs;
      this.enrichSongs(songs);
      this.enrichArtists(songs.map((s: any) => s.cantante).filter(Boolean));
      this.rebuildDerived();
    });
    this.songService.getRecentSongs().pipe(catchError(() => of([] as Cancion[]))).subscribe(songs => {
      this.recentSongs = songs;
      this.enrichSongs(songs);
      this.rebuildDerived();
    });
    this.playlistService.getPlaylists().pipe(catchError(() => of([]))).subscribe(list => {
      this.playlists = Array.isArray(list) ? list : [];
      this.buildQuick();
    });
    this.songService.getCanciones().pipe(catchError(() => of([] as Cancion[]))).subscribe(songs => this.loadLocalArtists(songs));
    this.loadRecentlyPlayed();
    this.week = this.listenLog.week();
  }

  ngOnDestroy() { this.subs.unsubscribe(); }

  // ── Ánimo: cambia el acento de la app, la fila principal, la mezcla y las recomendaciones ──
  selectMood(m: Mood) { this.moodService.select(m.id); }

  private loadMoodRow(): void {
    const mine = ++this.moodToken;
    if (this.mood.query === null) {
      this.rowSongs = this.trending;
      this.rowLoading = !this.trendingLoaded;
      this.rebuildDerived();
      return;
    }
    this.rowLoading = true;
    this.rowSongs = [];
    this.audius.searchTracks(this.mood.query, 20).subscribe(tracks => {
      if (mine !== this.moodToken) return;
      this.rowSongs = tracks.map(t => this.audius.toCancion(t));
      this.rowLoading = false;
      this.rebuildDerived();
    });
  }

  get rowTitle(): string {
    return this.mood.query === null ? 'Top canciones de la semana' : `${this.mood.label} en Audius`;
  }

  /** Artistas de Auralis (cantantes aprobados) con su género más frecuente. */
  private loadLocalArtists(songs: Cancion[]): void {
    this.artistService.getAllArtists().pipe(catchError(() => of([] as any[]))).subscribe(list => {
      const genreOf = new Map<string, Map<string, number>>();
      songs.forEach(s => {
        const id = s.cantante?._id;
        if (!id || !s.genero) return;
        const m = genreOf.get(id) || new Map<string, number>();
        m.set(s.genero, (m.get(s.genero) || 0) + 1);
        genreOf.set(id, m);
      });
      this.localArtists = (Array.isArray(list) ? list : []).map(a => {
        const g = [...(genreOf.get(a._id)?.entries() || [])].sort((x, y) => y[1] - x[1])[0];
        return { id: a._id, name: a.cantante || a.nombre || 'Artista', avatar: a.avatar || '', genre: g ? g[0] : '' };
      });
    });
  }

  private loadRecentlyPlayed(): void {
    try {
      this.recentlyPlayed = JSON.parse(localStorage.getItem('recentlyPlayed') || '[]');
      this.buildQuick();
    } catch { this.recentlyPlayed = []; }
  }

  private enrichSongs(songs: any[]): void {
    const payload = songs.slice(0, 10).map((s: any) => ({
      id: s._id,
      titulo: s.titulo,
      artista: s.cantante?.cantante || ''
    }));
    if (!payload.length) return;
    this.spotifyService.enrichSongs(payload).subscribe({
      next: results => results.forEach((r: any) => {
        if (r.imagen) this.spotifyImages.set(r.id, r.imagen);
        if (r.externalUrl) this.spotifyLinks.set(r.id, r.externalUrl);
        if (r.preview) this.spotifyPreviews.set(r.id, r.preview);
      }),
      error: () => {}
    });
  }

  private enrichArtists(artists: any[]): void {
    const unique = [...new Map(artists.map((a: any) => [a._id, a])).values()].slice(0, 8);
    if (!unique.length) return;
    const payload = unique.map((a: any) => ({ id: a._id, nombre: a.cantante || a.nombre }));
    this.spotifyService.enrichArtists(payload).subscribe({
      next: results => results.forEach((r: any) => {
        if (r.imagen) this.artistImages.set(r.id, r.imagen);
        if (r.externalUrl) this.artistLinks.set(r.id, r.externalUrl);
      }),
      error: () => {}
    });
  }


  private buildQuick(): void {
    const items: QuickItem[] = [];
    const favs = this.favorites.list;
    items.push({
      key: 'favoritas', label: 'Canciones favoritas',
      hint: `${favs.length} ${favs.length === 1 ? 'canción' : 'canciones'}`,
      cover: favs[0] ? this.getImageUrl(favs[0]) : '', seed: 'favoritas',
      playing: favs.some(f => f._id === this.currentId),
      run: () => this.playFavorites(),
    });
    const top = this.trending[0] || this.mostPlayedSongs[0];
    items.push({
      key: 'top', label: 'Lo más escuchado', hint: top ? songTitle(top) : 'Sin datos todavía',
      cover: top ? this.getImageUrl(top) : '', seed: 'top', playing: !!top && top._id === this.currentId,
      run: () => top && this.playSong(top),
    });
    const last = this.recentlyPlayed[0];
    items.push({
      key: 'recientes', label: 'Recientes', hint: last ? songTitle(last) : 'Aún no escuchas nada',
      cover: last ? this.getImageUrl(last) : '', seed: 'recientes', playing: false,
      run: () => last ? this.scrollTo('recientes') : this.playRandomSong(),
    });
    items.push({
      key: 'descubrimientos', label: 'Descubrimientos', hint: 'Una canción al azar',
      cover: '', seed: 'descubrimientos', playing: false, run: () => this.playRandomSong(),
    });
    this.playlists.slice(0, 4).forEach(p => items.push({
      key: 'pl' + p._id, label: p.nombre, hint: `Playlist · ${p.canciones?.length || 0}`,
      cover: '', seed: p._id, playing: false, run: () => this.router.navigate(['/playlist', p._id]),
    }));
    this.quickItems = items;
  }

  /** Mezcla del día y "Hecho para ti" a partir del ánimo activo; "Artistas de Audius" desde las tendencias. */
  private rebuildDerived(): void {
    const day = new Date().toISOString().slice(0, 10);
    const source = this.rowSongs.length ? this.rowSongs : this.trending;
    const extra = [...this.trending, ...this.mostPlayedSongs].filter(s => !source.some(t => t._id === s._id));
    this.mix = this.shuffle(source.length ? source : extra, day + this.mood.id).slice(0, 12);
    const rest = [...source.filter(s => !this.mix.includes(s)), ...extra];
    this.forYou = this.shuffle(rest, day + this.mood.id + 'u').slice(0, 12);

    const seen = new Set<string>();
    const list: ArtistItem[] = [];
    this.trendingTracks.forEach(t => {
      if (seen.has(t.artist.handle)) return;
      seen.add(t.artist.handle);
      list.push({ name: t.artist.name, avatar: t.artist.avatar, seed: t.artist.handle, href: t.artist.profileUrl, external: true });
    });
    this.artists = list.slice(0, 14);
    this.buildQuick();
  }

  /** Orden aleatorio estable para el día (la misma mezcla todo el día). */
  private shuffle<T>(arr: T[], seed: string): T[] {
    let h = 2166136261;
    for (let i = 0; i < seed.length; i++) { h ^= seed.charCodeAt(i); h = Math.imul(h, 16777619); }
    const rand = () => { h = (Math.imul(h, 1664525) + 1013904223) >>> 0; return h / 4294967296; };
    const out = [...arr];
    for (let i = out.length - 1; i > 0; i--) {
      const j = Math.floor(rand() * (i + 1));
      [out[i], out[j]] = [out[j], out[i]];
    }
    return out;
  }

  get mixMinutes(): number {
    const secs = this.mix.reduce((n, s) => n + (s.duracion || 0), 0);
    return Math.round(secs / 60);
  }

  /** Canciones de Auralis para la fila "Nuevo en Auralis". */
  get freshSongs(): Cancion[] {
    return this.recentSongs.length ? this.recentSongs : this.mostPlayedSongs;
  }

  get userName(): string {
    try {
      const stored = localStorage.getItem('user');
      return stored ? JSON.parse(stored)?.nombre?.split(' ')[0] || '' : '';
    } catch { return ''; }
  }

  get greeting(): string {
    const h = new Date().getHours();
    const g = h >= 6 && h < 12 ? 'Buenos días' : h >= 12 && h < 19 ? 'Buenas tardes' : 'Buenas noches';
    return this.userName ? `${g}, ${this.userName}` : g;
  }

  playSong(song: Cancion) {
    if (!song) return;
    const preview = this.spotifyPreviews.get((song as any)._id);
    const enriched = (preview ? { ...song, fileUrl: preview } : song) as Cancion;
    this.songService.setCurrentSong(enriched);
    this.songService.setIsPlaying(true);
    setTimeout(() => this.loadRecentlyPlayed(), 500);
  }

  playRandomSong() {
    const pool = [...this.trending, ...this.mostPlayedSongs, ...this.recentSongs];
    if (!pool.length) return;
    let s: Cancion;
    do { s = pool[Math.floor(Math.random() * pool.length)]; }
    while (s._id === this.currentId && pool.length > 1);
    this.playSong(s);
  }

  playMix() { if (this.mix[0]) this.playSong(this.mix[0]); }

  playFavorites() {
    const favs = this.favorites.list;
    if (!favs.length) {
      this.alert.notify('info', 'Toca el corazón del reproductor para guardar favoritas');
      return;
    }
    this.playSong(favs[0]);
  }

  onSongSelected(song: Cancion) { this.playSong(song); }

  scrollTo(id: string): void {
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  get weekHasData(): boolean { return this.week.minutes > 0 || !!this.week.topSong; }

  weekCover(url: string): string { return url ? coverUrl({ imagen: url }) : ''; }

  // ── Datos para las tarjetas ──
  title = songTitle;
  artist = songArtist;
  seed = songSeed;
  tagOf(s: Cancion): string { return s.fuente === 'audius' ? 'Audius' : ''; }
  artistUrl(s: Cancion): string { return s.audius?.artistUrl || ''; }
  isCurrent(s: Cancion): boolean { return !!s._id && s._id === this.currentId; }

  getImageUrl(song: any): string {
    const spotify = this.spotifyImages.get(song?._id);
    if (spotify) return spotify;
    if (!song?.imagen) return '';
    return song.imagen.startsWith('http')
      ? song.imagen
      : `https://res.cloudinary.com/dbt58u6ag/image/upload/v1740519430/${song.imagen}`;
  }

  getArtistImage(artist: any): string {
    return this.artistImages.get(artist?._id) || artist?.avatar || '';
  }

  getSpotifyLink(id: string): string | null {
    return this.spotifyLinks.get(id) || null;
  }
}
