import { Component, ElementRef, OnDestroy, OnInit, ViewChild } from '@angular/core';
import { DatePipe, DecimalPipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Subject, Subscription, firstValueFrom } from 'rxjs';
import { debounceTime, distinctUntilChanged } from 'rxjs/operators';
import { HeaderComponent } from '../../../components/header/header.component';
import { SidebarComponent } from '../../../components/sidebar/sidebar.component';
import { FrogComponent } from '../../../components/frog/frog.component';
import { GeometricCoverComponent } from '../../../components/geometric-cover/geometric-cover.component';
import { AdminService, CancionAdmin } from '../../../services/admin.service';
import { AlertService } from '../../../services/alert.service';
import { SongService } from '../../../services/song.service';
import { descargarCsv } from '../../../utils/csv';

type Col = 'titulo' | 'genero' | 'plays' | 'estado' | 'createdAt';
const ESTADO: Record<string, string> = { publicada: 'Publicada', revision: 'En revisión', oculta: 'Oculta' };

@Component({
  standalone: true,
  selector: 'app-admin-canciones',
  imports: [HeaderComponent, SidebarComponent, FrogComponent, GeometricCoverComponent, FormsModule, DatePipe, DecimalPipe],
  templateUrl: './admin-canciones.component.html',
  styleUrls: ['./admin-canciones.component.css'],
})
export class AdminCancionesComponent implements OnInit, OnDestroy {
  items: CancionAdmin[] = [];
  total = 0; pagina = 1; paginas = 1; limite = 10;
  cargando = true; error = false;
  q = ''; estado = '';
  sort: Col = 'createdAt'; dir: 'asc' | 'desc' = 'desc';
  trabajando = new Set<string>();
  readonly estadoTxt = ESTADO;
  editando: CancionAdmin | null = null;
  form = { titulo: '', album: '', genero: '', estado: 'publicada' };
  @ViewChild('dlg') dlg?: ElementRef<HTMLDialogElement>;
  private buscar$ = new Subject<string>();
  private sub = new Subscription();

  constructor(private admin: AdminService, private alert: AlertService, private songs: SongService) {}

  ngOnInit(): void {
    this.sub.add(this.buscar$.pipe(debounceTime(300), distinctUntilChanged()).subscribe(() => { this.pagina = 1; this.cargar(); }));
    this.cargar();
  }
  ngOnDestroy(): void { this.sub.unsubscribe(); }

  escribir(v: string): void { this.q = v; this.buscar$.next(v); }
  filtrar(): void { this.pagina = 1; this.cargar(); }
  ir(p: number): void { this.pagina = Math.min(Math.max(p, 1), this.paginas); this.cargar(); }
  ordenar(c: Col): void {
    if (this.sort === c) this.dir = this.dir === 'asc' ? 'desc' : 'asc'; else { this.sort = c; this.dir = c === 'titulo' || c === 'genero' ? 'asc' : 'desc'; }
    this.pagina = 1; this.cargar();
  }
  ariaSort(c: Col): string { return this.sort === c ? (this.dir === 'asc' ? 'ascending' : 'descending') : 'none'; }
  flecha(c: Col): string { return this.sort === c ? (this.dir === 'asc' ? '▲' : '▼') : ''; }

  private consulta(extra: Record<string, any> = {}) { return { q: this.q.trim(), estado: this.estado, sort: this.sort, dir: this.dir, ...extra }; }

  cargar(): void {
    this.cargando = true; this.error = false;
    this.admin.canciones(this.consulta({ page: this.pagina, limit: this.limite })).subscribe({
      next: r => { this.items = r.items; this.total = r.total; this.paginas = r.paginas; this.pagina = r.pagina; this.cargando = false; },
      error: () => { this.cargando = false; this.error = true; },
    });
  }

  get hayFiltros(): boolean { return !!(this.q || this.estado); }
  limpiar(): void { this.q = ''; this.estado = ''; this.pagina = 1; this.cargar(); }

  escuchar(c: CancionAdmin): void {
    this.songs.setCurrentSong({ ...(c as any), plays: c.plays } as any);
    this.songs.setIsPlaying(true);
  }

  editar(c: CancionAdmin): void {
    this.editando = c;
    this.form = { titulo: c.titulo, album: c.album, genero: c.genero, estado: c.estado };
    this.dlg?.nativeElement.showModal();
  }
  cerrarEdicion(): void { this.dlg?.nativeElement.close(); this.editando = null; }

  guardar(): void {
    const c = this.editando;
    if (!c || !this.form.titulo.trim()) return;
    this.aplicar(c, this.admin.editarCancion(c._id, this.form as any), 'Canción actualizada', () => this.cerrarEdicion());
  }

  async alternarVisibilidad(c: CancionAdmin): Promise<void> {
    const ocultar = c.estado !== 'oculta';
    if (ocultar) {
      const ok = await this.alert.confirm('¿Ocultar esta canción?', `“${c.titulo}” dejará de aparecer en Auralis, pero no se borra.`, 'Ocultar');
      if (!ok.isConfirmed) return;
    }
    this.aplicar(c, this.admin.editarCancion(c._id, { estado: ocultar ? 'oculta' : 'publicada' }), ocultar ? 'Canción oculta' : 'Canción publicada');
  }

  async eliminar(c: CancionAdmin): Promise<void> {
    const ok = await this.alert.confirm('¿Eliminar esta canción?', `“${c.titulo}” se borrará de Auralis y de las playlists donde esté. No se puede deshacer.`, 'Sí, eliminar');
    if (!ok.isConfirmed) return;
    this.aplicar(c, this.admin.eliminarCancion(c._id), 'Canción eliminada');
  }

  private aplicar(c: CancionAdmin, peticion: import('rxjs').Observable<any>, mensaje: string, despues?: () => void): void {
    this.trabajando.add(c._id);
    peticion.subscribe({
      next: () => { this.trabajando.delete(c._id); this.alert.notify('success', mensaje); despues?.(); this.cargar(); },
      error: e => { this.trabajando.delete(c._id); this.alert.error('No se pudo completar', e?.error?.message || e?.error?.mensaje || 'Inténtalo de nuevo.'); },
    });
  }

  exportar(): void {
    this.admin.canciones(this.consulta({ page: 1, limit: 100 })).subscribe({
      next: async r => {
        let todas = [...r.items];
        for (let p = 2; p <= r.paginas; p++) todas = todas.concat((await firstValueFrom(this.admin.canciones(this.consulta({ page: p, limit: 100 })))).items);
        descargarCsv('canciones-auralis.csv', ['Título', 'Artista', 'Género', 'Reproducciones', 'Estado', 'Fecha'],
          todas.map(c => [c.titulo, c.cantante?.cantante || '', c.genero, c.plays, ESTADO[c.estado], c.createdAt?.slice(0, 10)]));
      },
      error: () => this.alert.error('No se pudo exportar', 'Inténtalo de nuevo.'),
    });
  }
}
