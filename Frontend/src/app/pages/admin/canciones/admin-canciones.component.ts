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

