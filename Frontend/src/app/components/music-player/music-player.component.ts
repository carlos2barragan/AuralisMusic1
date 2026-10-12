import { Component, OnInit, OnDestroy, Input, Output, EventEmitter, HostListener } from '@angular/core';
import { Howl, Howler } from 'howler';
import { Observable, Subscription, of } from 'rxjs';
import { SongService } from '../../services/song.service';
import { Cancion } from '../../models/cancion.model';

import { map, switchMap, take } from 'rxjs/operators';
import { Router } from '@angular/router';
import { UserService } from '../../services/user.service';
import { AudiusService } from '../../services/audius.service';
import { UIStateService } from '../../services/ui-state.service';
import { FavoritesService } from '../../services/favorites.service';
import { PlaybackService } from '../../services/playback.service';
import { ListeningLogService } from '../../services/listening-log.service';
import { GeometricCoverComponent } from '../geometric-cover/geometric-cover.component';
import { WaveformProgressComponent } from '../waveform-progress/waveform-progress.component';
import { coverUrl, songArtist, songSeed, songTitle } from '../../utils/song-utils';

@Component({
  selector: 'app-music-player',
  standalone: true,
  templateUrl: './music-player.component.html',
  styleUrls: ['./music-player.component.css'],
  imports: [GeometricCoverComponent, WaveformProgressComponent]
})
export class MusicPlayerComponent implements OnInit, OnDestroy {
  @Input() currentSong: Cancion | null = null;
  @Input() isPlaying: boolean = false;
  @Output() isPlayingChange = new EventEmitter<boolean>();

  private sound: Howl | null = null;
  private songSubscription!: Subscription;
  private interval: any;
  private history: Cancion[] = [];
  private currentSongIndex: number = -1;
  /** Instante en que empezó el tramo de escucha actual (para "Tu semana en sonido"). */
  private listenStart: number | null = null;

  volume: number = 0.7;
  private lastVolume: number = 0.7;
  currentTime: number = 0;
  duration: number = 0;
  shuffleOn = false;
  repeatOn = false;

  constructor(
    private songService: SongService,
    private router: Router,
    private userService: UserService,
    private audius: AudiusService,
    public ui: UIStateService,
    private favs: FavoritesService,
    private playback: PlaybackService,
    private listenLog: ListeningLogService
  ) {}

  ngOnInit() {
    this.songSubscription = this.songService.currentSong$.subscribe(song => {
      if (song) {
        this.destroySound();
        this.currentSong = song;
        this.playCurrentSong();
      }
    });
  }

  ngOnDestroy() {
    this.songSubscription.unsubscribe();
    this.destroySound();
    clearInterval(this.interval);
  }

  get progress(): number {
    if (!this.duration || isNaN(this.duration) || this.duration === 0) return 0;
    return Math.min(100, (this.currentTime / this.duration) * 100);
  }

  private playCurrentSong() {
    if (!this.currentSong?.fileUrl) return;

    const isAudius = this.currentSong.fuente === 'audius';
    this.sound = new Howl({
      src: [this.currentSong.fileUrl],
      // El endpoint de stream de Audius no termina en .mp3: Howler necesita saber el formato.
      ...(isAudius ? { format: ['mp3'] } : {}),
      html5: true,
      volume: this.volume,
      onplay: () => {
        if (this.listenStart === null) this.listenStart = Date.now();
        this.isPlaying = true;
        this.isPlayingChange.emit(true);
        this.trackProgress();
        const user = JSON.parse(localStorage.getItem('user') || 'null');
        // Las de Audius no suman a una canción de la base de datos, pero sí cuentan en las estadísticas.
        if (user?._id && this.currentSong) {
          const s: any = this.currentSong;
          this.userService.registerPlay(user._id, {
            cancionId: s._id || '',
            titulo: songTitle(s),
            cantante: songArtist(s),
            genero: s.genero || '',
            imagen: isAudius ? (coverUrl(s) || '') : (s.imagen || ''),
            fuente: isAudius ? 'audius' : 'auralis'
          }).subscribe();
        }
        // Save full song object to recently played in localStorage
        try {
          const recent: any[] = JSON.parse(localStorage.getItem('recentlyPlayed') || '[]');
          const filtered = recent.filter((s: any) => s._id !== (this.currentSong as any)?._id);
          filtered.unshift(this.currentSong);
          localStorage.setItem('recentlyPlayed', JSON.stringify(filtered.slice(0, 15)));
        } catch {}
      },
      onend: () => {
        if (this.repeatOn) {
          this.sound?.play();
        } else {
          this.nextSong();
        }
      }
    });

    this.sound.play();
  }

  togglePlay() {
    if (!this.sound) return;
    if (this.sound.playing()) {
      this.sound.pause();
      this.flushListen();
      this.isPlaying = false;
    } else {
      this.sound.play();
      this.listenStart = Date.now();
      this.isPlaying = true;
      this.trackProgress();
    }
    this.isPlayingChange.emit(this.isPlaying);
    this.songService.setIsPlaying(this.isPlaying);
  }

  get liked(): boolean { return this.favs.has(this.currentSong?._id); }

  toggleLike() { if (this.currentSong) this.favs.toggle(this.currentSong); }
  openLyrics() { this.ui.setKaraoke(true); }

  togglePanel() { this.ui.toggleNowPlaying(); }

  get title(): string { return songTitle(this.currentSong); }
  get cover(): string { return coverUrl(this.currentSong); }
  get seed(): string { return songSeed(this.currentSong); }

  seekFraction(f: number) {
    if (!this.sound || !this.duration) return;
    const t = f * this.duration;
    this.sound.seek(t);
    this.currentTime = t;
  }

  /** Atajos: Espacio = play/pausa, Ctrl+→ / Ctrl+← = siguiente / anterior. */
  @HostListener('document:keydown', ['$event'])
  onShortcut(e: KeyboardEvent) {
    if (!this.currentSong) return;
    const t = e.target as HTMLElement | null;
    const typing = !!t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName));
    if (typing) return;
    if (e.code === 'Space' && !e.ctrlKey && !e.metaKey && !e.altKey) {
      // Un botón o enlace enfocado ya reacciona al Espacio por sí mismo.
      if (t && /^(BUTTON|A)$/.test(t.tagName)) return;
      e.preventDefault();
      this.togglePlay();
    } else if (e.ctrlKey && e.key === 'ArrowRight') {
      e.preventDefault();
      this.nextSong();
    } else if (e.ctrlKey && e.key === 'ArrowLeft') {
      e.preventDefault();
      this.prevSong();
    }
  }
  toggleShuffle() { this.shuffleOn = !this.shuffleOn; }
  toggleRepeat() { this.repeatOn = !this.repeatOn; }

  setVolume(e: Event) {
    this.volume = Number((e.target as HTMLInputElement).value);
    Howler.volume(this.volume);
  }

  toggleMute() {
    if (this.volume > 0) {
      this.lastVolume = this.volume;
      this.volume = 0;
    } else {
      this.volume = this.lastVolume || 0.7;
    }
    Howler.volume(this.volume);
  }

  seekClick(e: MouseEvent) {
    const track = e.currentTarget as HTMLElement;
    const rect = track.getBoundingClientRect();
    const pct = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    const seekTime = pct * this.duration;
    if (this.sound) {
      this.sound.seek(seekTime);
      this.currentTime = seekTime;
    }
  }

  seekVolume(e: MouseEvent) {
    const track = e.currentTarget as HTMLElement;
    const rect = track.getBoundingClientRect();
    this.volume = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    Howler.volume(this.volume);
  }

  private trackProgress() {
    clearInterval(this.interval);
    this.interval = setInterval(() => {
      if (this.sound?.playing()) {
        this.currentTime = this.sound.seek() as number;
        this.duration = this.sound.duration() as number;
        this.playback.set(this.currentTime);
      }
    }, 250);
  }

  nextSong() {
    this.destroySound();
    this.nextCandidates().pipe(take(1)).subscribe(canciones => {
      if (!canciones.length) return;
      let next: Cancion;
      do {
        next = canciones[Math.floor(Math.random() * canciones.length)];
      } while (this.currentSong && (next as any)._id === (this.currentSong as any)._id && canciones.length > 1);

      if (this.currentSong) {
        this.history.push(this.currentSong);
        this.currentSongIndex = this.history.length - 1;
      }

      this.currentSong = next;
      this.songService.setCurrentSong(next);
      this.playCurrentSong();
    });
  }

  /** Si suena una pista de Audius, la siguiente sale de las tendencias de Audius; si no, del catálogo de Auralis. */
  private nextCandidates(): Observable<Cancion[]> {
    if (this.currentSong?.fuente !== 'audius') return this.songService.getCanciones();
    return this.audius.getTrending(20).pipe(
      map(tracks => tracks.map(t => this.audius.toCancion(t))),
      switchMap(list => (list.length ? of(list) : this.songService.getCanciones()))
    );
  }

  prevSong() {
    if (this.history.length > 0 && this.currentSongIndex >= 0) {
      this.destroySound();
      this.currentSong = this.history[this.currentSongIndex];
      this.currentSongIndex = Math.max(this.currentSongIndex - 1, 0);
      this.songService.setCurrentSong(this.currentSong);
      this.playCurrentSong();
    }
  }

  goToArtist() {
    const cantanteId = (this.currentSong?.cantante as any)?._id;
    if (cantanteId) this.router.navigate(['/artist', cantanteId]);
  }

  private flushListen() {
    if (this.listenStart !== null) this.listenLog.log(this.currentSong, (Date.now() - this.listenStart) / 1000);
    this.listenStart = null;
  }

  private destroySound() {
    this.flushListen();
    if (this.sound) {
      if (this.sound.playing()) this.sound.stop();
      this.sound.unload();
      this.sound = null;
    }
    Howler.stop();
    clearInterval(this.interval);
    this.currentTime = 0;
    this.duration = 0;
  }

  formatTime(time: number): string {
    if (isNaN(time) || time < 0) return '0:00';
    const m = Math.floor(time / 60);
    const s = Math.floor(time % 60);
    return `${m}:${s < 10 ? '0' : ''}${s}`;
  }
}
