import { Component, OnDestroy, OnInit } from '@angular/core';
import { DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { Subject, Subscription, firstValueFrom } from 'rxjs';
import { debounceTime, distinctUntilChanged } from 'rxjs/operators';
import { HeaderComponent } from '../../../components/header/header.component';
import { SidebarComponent } from '../../../components/sidebar/sidebar.component';
import { FrogComponent } from '../../../components/frog/frog.component';
import { AdminService, UsuarioAdmin } from '../../../services/admin.service';
import { AlertService } from '../../../services/alert.service';
import { descargarCsv } from '../../../utils/csv';

type Col = 'nombre' | 'email' | 'rol' | 'plan' | 'createdAt';
const ROL: Record<string, string> = { usuario: 'Oyente', cantante: 'Artista', administrador: 'Admin' };
const ESTADO: Record<string, string> = { en_linea: 'En línea', desconectado: 'Desconectado', suspendido: 'Suspendido' };

@Component({
  standalone: true,
  selector: 'app-admin-usuarios',
  imports: [HeaderComponent, SidebarComponent, FrogComponent, FormsModule, RouterLink, DatePipe],
  templateUrl: './admin-usuarios.component.html',
  styleUrls: ['./admin-usuarios.component.css'],
})
export class AdminUsuariosComponent implements OnInit, OnDestroy {
  items: UsuarioAdmin[] = [];
  total = 0; pagina = 1; paginas = 1; limite = 10;
  cargando = true; error = false;
  q = ''; rol = ''; plan = ''; estado = ''; desde = ''; hasta = '';
  sort: Col = 'createdAt'; dir: 'asc' | 'desc' = 'desc';
  yo = '';
  trabajando = new Set<string>();
  readonly rolTxt = ROL; readonly estadoTxt = ESTADO;
  private buscar$ = new Subject<string>();
  private sub = new Subscription();

  constructor(private admin: AdminService, private alert: AlertService) {}

  ngOnInit(): void {
    try { this.yo = JSON.parse(localStorage.getItem('user') || '{}')._id || ''; } catch { this.yo = ''; }
    this.sub.add(this.buscar$.pipe(debounceTime(300), distinctUntilChanged()).subscribe(() => { this.pagina = 1; this.cargar(); }));
    this.cargar();
  }
  ngOnDestroy(): void { this.sub.unsubscribe(); }

  escribir(v: string): void { this.q = v; this.buscar$.next(v); }
  filtrar(): void { this.pagina = 1; this.cargar(); }
  ir(p: number): void { this.pagina = Math.min(Math.max(p, 1), this.paginas); this.cargar(); }

  ordenar(c: Col): void {
    if (this.sort === c) this.dir = this.dir === 'asc' ? 'desc' : 'asc'; else { this.sort = c; this.dir = c === 'createdAt' ? 'desc' : 'asc'; }
    this.pagina = 1; this.cargar();
  }
  ariaSort(c: Col): string { return this.sort === c ? (this.dir === 'asc' ? 'ascending' : 'descending') : 'none'; }
  flecha(c: Col): string { return this.sort === c ? (this.dir === 'asc' ? '▲' : '▼') : ''; }

  private consulta(extra: Record<string, any> = {}) {
    return { q: this.q.trim(), rol: this.rol, plan: this.plan, estado: this.estado, desde: this.desde, hasta: this.hasta, sort: this.sort, dir: this.dir, ...extra };
  }

