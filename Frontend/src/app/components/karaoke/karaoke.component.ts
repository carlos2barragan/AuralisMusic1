import { Component, ElementRef, HostListener, OnDestroy, OnInit } from '@angular/core';
import { Subscription } from 'rxjs';
import { Cancion } from '../../models/cancion.model';
import { LyricLine, LyricsService, activeLine } from '../../services/lyrics.service';
import { PlaybackService } from '../../services/playback.service';
import { SongService } from '../../services/song.service';
import { UIStateService } from '../../services/ui-state.service';
import { GeometricCoverComponent } from '../geometric-cover/geometric-cover.component';
import { coverUrl, songArtist, songSeed, songTitle } from '../../utils/song-utils';

/** Letra a pantalla completa: la línea que suena se ilumina sobre el color de la portada. */
@Component({
  selector: 'app-karaoke',
  standalone: true,
  imports: [GeometricCoverComponent],
  templateUrl: './karaoke.component.html',
  styleUrls: ['./karaoke.component.css']
})
export class KaraokeComponent implements OnInit, OnDestroy {
  open = false;
  song: Cancion | null = null;
  loading = false;
  lines: LyricLine[] = [];
  plain = '';
  idx = -1;

  private subs = new Subscription();
  private token = 0;

  constructor(private ui: UIStateService, private songs: SongService, private playback: PlaybackService,
              private lyrics: LyricsService, private host: ElementRef<HTMLElement>) {}

  ngOnInit(): void {
    this.subs.add(this.ui.karaoke$.subscribe(o => {
      this.open = o;
      document.body.style.overflow = o ? 'hidden' : '';
      if (o) { this.load(); setTimeout(() => this.host.nativeElement.querySelector<HTMLElement>('.k-close')?.focus()); }
    }));
    this.subs.add(this.songs.currentSong$.subscribe(s => { this.song = s; if (this.open) this.load(); }));
    this.subs.add(this.playback.time$.subscribe(t => {
      if (!this.open || !this.lines.length) return;
      const i = activeLine(this.lines, t);
      if (i !== this.idx) {
        this.idx = i;
        setTimeout(() => this.host.nativeElement.querySelector('.k-line.on')?.scrollIntoView({ block: 'center', behavior: 'smooth' }));
      }
    }));
  }

  ngOnDestroy(): void { this.subs.unsubscribe(); document.body.style.overflow = ''; }

  close(): void { this.ui.setKaraoke(false); }

  @HostListener('document:keydown.escape')
  onEscape(): void { if (this.open) this.close(); }

  private load(): void {
    const mine = ++this.token;
    this.lines = []; this.plain = ''; this.idx = -1; this.loading = true;
    this.lyrics.get(this.song).subscribe(l => {
      if (mine !== this.token) return;
      this.loading = false;
      this.lines = l?.synced || [];
      this.plain = l?.plain || '';
      this.idx = activeLine(this.lines, this.playback.time);
    });
  }

  title = songTitle;
  artist = songArtist;
  cover = coverUrl;
  seed = songSeed;
}
