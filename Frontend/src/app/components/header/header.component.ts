import { Component, OnInit, OnDestroy, HostListener } from '@angular/core';
import { NotificationMenuComponent } from '../notification-menu/notification-menu.component';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { AuthService } from '../../services/auth.service';
import { UIStateService } from '../../services/ui-state.service';
import { SongService } from '../../services/song.service';
import { AlertService } from '../../services/alert.service';
import { AudiusService, AudiusTrack } from '../../services/audius.service';
import { GeometricCoverComponent } from '../geometric-cover/geometric-cover.component';
import { coverUrl, songSeed, songTitle } from '../../utils/song-utils';
import { Subject, Subscription } from 'rxjs';
import { debounceTime, distinctUntilChanged, switchMap, catchError, of } from 'rxjs';

@Component({
  selector: 'app-header',
  standalone: true,
  imports: [RouterModule, CommonModule, FormsModule, GeometricCoverComponent, NotificationMenuComponent],
  templateUrl: './header.component.html',
  styleUrls: ['./header.component.css'],
})
export class HeaderComponent implements OnInit, OnDestroy {
  menuOpen = false;
  sidebarOpen = false;

  searchQuery = '';
  songs: any[] = [];
  dbResults: any[] = [];
  audiusTracks: AudiusTrack[] = [];
  private audiusLoading = false;
  isSearchOpen = false;

  private searchSubject = new Subject<string>();
  private subs = new Subscription();

  constructor(
    private authService: AuthService,
    private uiState: UIStateService,
    private songService: SongService,
    private alert: AlertService,
    private audius: AudiusService
  ) {}

  ngOnInit(): void {
    this.subs.add(this.uiState.sidebarOpen$.subscribe(v => this.sidebarOpen = v));
    this.songService.getCanciones().subscribe({ next: d => this.songs = d, error: () => {} });

    // Audius: canciones completas.
    this.subs.add(
      this.searchSubject.pipe(
        debounceTime(320),
        distinctUntilChanged(),
        switchMap(q => {
          if (!q.trim()) {
            this.audiusTracks = [];
            this.audiusLoading = false;
            return of([] as AudiusTrack[]);
          }
          this.audiusLoading = true;
          return this.audius.searchTracks(q, 5);
        })
      ).subscribe(tracks => {
        this.audiusTracks = tracks;
        this.audiusLoading = false;
      })
    );
  }

  ngOnDestroy(): void {
    this.subs.unsubscribe();
  }

  /** Inicial del nombre del usuario para el avatar. */
  get userInitial(): string {
    try {
      const nombre = JSON.parse(localStorage.getItem('user') || 'null')?.nombre as string | undefined;
      return nombre?.trim().charAt(0).toUpperCase() || '♪';
    } catch { return '♪'; }
  }


  toggleMenu()    { this.menuOpen = !this.menuOpen; }
  toggleSidebar() { this.uiState.toggle(); }

  openSearch(): void {
    this.isSearchOpen = true;
    this.filterDb();
  }

  onInput(): void {
    this.filterDb();
    this.searchSubject.next(this.searchQuery);
  }

  private filterDb(): void {
    const q = this.searchQuery.toLowerCase().trim();
    this.dbResults = q
      ? this.songs.filter(s =>
          s.titulo?.toLowerCase().includes(q) ||
          s.cantante?.cantante?.toLowerCase().includes(q) ||
          s.album?.toLowerCase().includes(q)
        ).slice(0, 5)
      : [];
  }

  get searchBusy(): boolean {
    return this.audiusLoading;
  }

  get hasResults(): boolean {
    return this.audiusTracks.length > 0 || this.dbResults.length > 0;
  }

  playSong(song: any): void {
    this.songService.setCurrentSong(song);
    this.songService.setIsPlaying(true);
    this.clearSearch();
  }

  playAudiusTrack(track: AudiusTrack): void {
    this.songService.setCurrentSong(this.audius.toCancion(track));
    this.songService.setIsPlaying(true);
    this.clearSearch();
  }

  titleOf(s: any): string { return songTitle(s); }
  coverOf(s: any): string { return coverUrl(s); }
  seedOf(s: any): string { return songSeed(s); }

  /** Ctrl+K enfoca el buscador desde cualquier pantalla. */
  @HostListener('document:keydown', ['$event'])
  onSearchShortcut(e: KeyboardEvent): void {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
      e.preventDefault();
      const input = document.querySelector<HTMLInputElement>('.hs-input');
      input?.focus();
      input?.select();
    }
  }

  clearSearch(): void {
    this.searchQuery = '';
    this.dbResults = [];
    this.audiusTracks = [];
    this.isSearchOpen = false;
    this.audiusLoading = false;
  }

  logout() {
    this.menuOpen = false;
    this.authService.logout();
  }

  @HostListener('document:click', ['$event'])
  onDocClick(e: Event): void {
    const el = document.querySelector('.header-search');
    if (el && !el.contains(e.target as Node)) this.isSearchOpen = false;
    const menu = document.querySelector('.dropdown');
    if (menu && !menu.contains(e.target as Node)) this.menuOpen = false;
  }
}
