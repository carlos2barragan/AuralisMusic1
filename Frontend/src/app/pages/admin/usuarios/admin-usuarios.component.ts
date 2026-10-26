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

  cargar(): void {
    this.cargando = true; this.error = false;
    this.admin.usuarios(this.consulta({ page: this.pagina, limit: this.limite })).subscribe({
      next: r => { this.items = r.items; this.total = r.total; this.paginas = r.paginas; this.pagina = r.pagina; this.cargando = false; },
      error: () => { this.cargando = false; this.error = true; },
    });
  }

  limpiar(): void { this.q = ''; this.rol = this.plan = this.estado = this.desde = this.hasta = ''; this.pagina = 1; this.cargar(); }
  get hayFiltros(): boolean { return !!(this.q || this.rol || this.plan || this.estado || this.desde || this.hasta); }

  /** Exporta todos los usuarios que cumplen los filtros actuales (no solo la página visible). */
  exportar(): void {
    this.admin.usuarios(this.consulta({ page: 1, limit: 100 })).subscribe({
      next: async r => {
        let todos = [...r.items];
        for (let p = 2; p <= r.paginas; p++) todos = todos.concat((await firstValueFrom(this.admin.usuarios(this.consulta({ page: p, limit: 100 })))).items);
        descargarCsv('usuarios-auralis.csv', ['Nombre', 'Correo', 'Rol', 'Plan', 'Estado', 'Registro'],
          todos.map(u => [u.nombre, u.email, ROL[u.rol], u.plan === 'premium' ? 'Premium' : 'Free', ESTADO[u.estado], u.createdAt?.slice(0, 10)]));
      },
      error: () => this.alert.error('No se pudo exportar', 'Inténtalo de nuevo.'),
    });
  }

  async cambiarRol(u: UsuarioAdmin, nuevo: string): Promise<void> {
    if (nuevo === u.rol) return;
    const ok = await this.alert.confirm(`Cambiar el rol de ${u.nombre}`, `Pasará de ${ROL[u.rol]} a ${ROL[nuevo]}.`, 'Cambiar rol');
    if (!ok.isConfirmed) { this.cargar(); return; }
    this.aplicar(u, this.admin.cambiarRol(u._id, nuevo), 'Rol actualizado');
  }

  async cambiarPlan(u: UsuarioAdmin, nuevo: string): Promise<void> {
    if (nuevo === u.plan) return;
    const ok = await this.alert.confirm(`Cambiar el plan de ${u.nombre}`, `Pasará a ${nuevo === 'premium' ? 'Premium' : 'Free'}.`, 'Cambiar plan');
    if (!ok.isConfirmed) { this.cargar(); return; }
    this.aplicar(u, this.admin.cambiarPlan(u._id, nuevo), 'Plan actualizado');
  }

  async suspender(u: UsuarioAdmin): Promise<void> {
    const motivo = await this.alert.promptOptional(`Suspender a ${u.nombre}`, 'Motivo (opcional)', 'Suspender');
    if (motivo === null) return;
    const ok = await this.alert.confirm('¿Suspender esta cuenta?', `${u.nombre} no podrá iniciar sesión ni usar Auralis hasta que la reactives.`, 'Sí, suspender');
    if (!ok.isConfirmed) return;
    this.aplicar(u, this.admin.suspender(u._id, motivo), 'Usuario suspendido');
  }

  async reactivar(u: UsuarioAdmin): Promise<void> {
    const ok = await this.alert.confirm('¿Reactivar esta cuenta?', `${u.nombre} podrá volver a entrar.`, 'Reactivar');
    if (!ok.isConfirmed) return;
    this.aplicar(u, this.admin.reactivar(u._id), 'Usuario reactivado');
  }

  private aplicar(u: UsuarioAdmin, peticion: import('rxjs').Observable<any>, mensaje: string): void {
    this.trabajando.add(u._id);
    peticion.subscribe({
      next: () => { this.trabajando.delete(u._id); this.alert.notify('success', mensaje); this.cargar(); },
      error: e => { this.trabajando.delete(u._id); this.alert.error('No se pudo completar', e?.error?.message || 'Inténtalo de nuevo.'); this.cargar(); },
    });
  }
}
