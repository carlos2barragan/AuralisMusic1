import { Component, OnInit } from '@angular/core';
import { DatePipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { HeaderComponent } from '../../../components/header/header.component';
import { SidebarComponent } from '../../../components/sidebar/sidebar.component';
import { FrogComponent } from '../../../components/frog/frog.component';
import { AdminService, ReporteAdmin } from '../../../services/admin.service';
import { AlertService } from '../../../services/alert.service';
import { haceTiempo } from '../../../utils/notif-utils';

const TIPO: Record<string, string> = { cancion: 'Canción', perfil: 'Perfil', playlist: 'Playlist' };

@Component({
  standalone: true,
  selector: 'app-admin-reportes',
  imports: [HeaderComponent, SidebarComponent, FrogComponent, DatePipe, RouterLink],
  templateUrl: './admin-reportes.component.html',
  styleUrls: ['./admin-reportes.component.css'],
})
export class AdminReportesComponent implements OnInit {
  items: ReporteAdmin[] = [];
  cargando = true; error = false;
  filtro: '' | 'pendiente' | 'resuelto' | 'descartado' = 'pendiente';
  trabajando = new Set<string>();
  readonly tipoTxt = TIPO;
  readonly hace = (iso: string) => haceTiempo(iso);
  readonly filtros: { id: '' | 'pendiente' | 'resuelto' | 'descartado'; txt: string }[] = [
    { id: 'pendiente', txt: 'Pendientes' }, { id: 'resuelto', txt: 'Resueltos' }, { id: 'descartado', txt: 'Descartados' }, { id: '', txt: 'Todos' },
  ];

  constructor(private admin: AdminService, private alert: AlertService) {}

  ngOnInit(): void { this.cargar(); }

  elegir(f: '' | 'pendiente' | 'resuelto' | 'descartado'): void { this.filtro = f; this.cargar(); }

  cargar(): void {
    this.cargando = true; this.error = false;
    this.admin.reportes(this.filtro).subscribe({
      next: r => { this.items = r; this.cargando = false; },
      error: () => { this.cargando = false; this.error = true; },
    });
  }

  async descartar(r: ReporteAdmin): Promise<void> { this.resolver(r, 'descartar', 'Reporte descartado'); }

  async ocultar(r: ReporteAdmin): Promise<void> {
    const ok = await this.alert.confirm('¿Ocultar este contenido?', `“${r.objetivoNombre}” dejará de verse en Auralis. Podrás volver a publicarla desde Canciones.`, 'Ocultar');
    if (ok.isConfirmed) this.resolver(r, 'ocultar', 'Contenido oculto');
  }

  async suspender(r: ReporteAdmin): Promise<void> {
    const ok = await this.alert.confirm('¿Suspender al usuario?', 'Perderá el acceso a Auralis hasta que lo reactives desde Usuarios.', 'Sí, suspender');
    if (ok.isConfirmed) this.resolver(r, 'suspender', 'Usuario suspendido');
  }

  private resolver(r: ReporteAdmin, accion: 'descartar' | 'ocultar' | 'suspender', mensaje: string): void {
    this.trabajando.add(r._id);
    this.admin.resolverReporte(r._id, accion).subscribe({
      next: () => { this.trabajando.delete(r._id); this.alert.notify('success', mensaje); this.cargar(); },
      error: e => { this.trabajando.delete(r._id); this.alert.error('No se pudo completar', e?.error?.message || 'Inténtalo de nuevo.'); if (e?.status === 409) this.cargar(); },
    });
  }
}
