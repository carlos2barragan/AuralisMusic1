import { Component, OnDestroy, OnInit } from '@angular/core';
import { Subscription } from 'rxjs';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { AlertService } from '../../services/alert.service';
import { environment } from '../../../environments/environment';
import { Cancion } from '../../models/cancion.model';
import { SongService } from '../../services/song.service';
import { UIStateService } from '../../services/ui-state.service';
import { LyricLine, LyricsService, activeLine } from '../../services/lyrics.service';
import { PlaybackService } from '../../services/playback.service';
import { GeometricCoverComponent } from '../geometric-cover/geometric-cover.component';
import { coverUrl, songArtist, songSeed, songTitle } from '../../utils/song-utils';

/** Panel derecho plegable (320 px): portada grande, artista, letra y lo que sonó antes. */
@Component({
  selector: 'app-now-playing-panel',
  standalone: true,
  imports: [GeometricCoverComponent],
  templateUrl: './now-playing-panel.component.html',
  styleUrls: ['./now-playing-panel.component.css']
})
export class NowPlayingPanelComponent implements OnInit, OnDestroy {
  open = false;
  playing = false;
  song: Cancion | null = null;
  previous: Cancion[] = [];
  lines: LyricLine[] = [];
  plain = '';
  idx = -1;
  loadingLyrics = false;
  private token = 0;

  private subs = new Subscription();

  constructor(private songs: SongService, public ui: UIStateService, private lyrics: LyricsService, private playback: PlaybackService,
              private http: HttpClient, private alert: AlertService) {}
  /** Envía un reporte de la canción a los administradores. */
  async report(song: Cancion): Promise<void> {
    const motivo = await this.alert.prompt('Reportar esta canción', 'Cuéntanos qué pasa (contenido ofensivo, copia, spam…)', 'Enviar reporte');
    if (!motivo) return;
    const headers = new HttpHeaders({ Authorization: `Bearer ${localStorage.getItem('user_token') || ''}` });
    this.http.post(`${environment.apiUrl}/Api/reportes`, { tipo: 'cancion', objetivoId: song._id, motivo }, { headers }).subscribe({
      next: () => this.alert.notify('success', 'Gracias, revisaremos la canción'),
      error: e => this.alert.notify('error', e?.error?.message || 'No se pudo enviar el reporte'),
    });
  }

  ngOnInit(): void {
    this.subs.add(this.ui.nowPlayingOpen$.subscribe(v => { this.open = v; if (v) this.loadLyrics(); }));
    this.subs.add(this.playback.time$.subscribe(t => {
      if (!this.open || !this.lines.length) return;
      const i = activeLine(this.lines, t);
      if (i !== this.idx) {
        this.idx = i;
        setTimeout(() => document.querySelector('.np-line.on')?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }));
      }
    }));
    this.subs.add(this.songs.isPlaying$.subscribe(v => this.playing = v));
    this.subs.add(this.songs.currentSong$.subscribe(next => {
      if (this.song && next && this.song._id !== next._id) {
        this.previous = [this.song, ...this.previous.filter(p => p._id !== this.song!._id && p._id !== next._id)].slice(0, 8);
      }
      this.song = next;
      if (this.open) this.loadLyrics();
    }));
  }

  ngOnDestroy(): void { this.subs.unsubscribe(); }

  private loadLyrics(): void {
    const mine = ++this.token;
    this.lines = []; this.plain = ''; this.idx = -1; this.loadingLyrics = !!this.song;
    this.lyrics.get(this.song).subscribe(l => {
      if (mine !== this.token) return;
      this.loadingLyrics = false;
      this.lines = l?.synced || [];
      this.plain = l?.plain || '';
    });
  }

  openKaraoke(): void { this.ui.setKaraoke(true); }

  close(): void { this.ui.setNowPlaying(false); }

  play(s: Cancion): void {
    this.songs.setCurrentSong(s);
    this.songs.setIsPlaying(true);
  }

  title = songTitle;
  artist = songArtist;
  cover = coverUrl;
  seed = songSeed;
}
