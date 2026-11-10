import { Component, OnInit } from '@angular/core';
import { DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { SolicitudService } from '../../services/solicitud.service';
import { AlertService } from '../../services/alert.service';
import { HeaderComponent } from '../../components/header/header.component';
import { SidebarComponent } from '../../components/sidebar/sidebar.component';
import { FrogComponent } from '../../components/frog/frog.component';
import { GeometricCoverComponent } from '../../components/geometric-cover/geometric-cover.component';

const ESTADO: Record<string, string> = { pendiente: 'Pendiente', aceptada: 'Aprobada', rechazada: 'Rechazada' };

@Component({
  standalone: true,
  selector: 'app-admin-solicitudes',
  templateUrl: './admin-solicitudes.component.html',
  styleUrls: ['./admin-solicitudes.component.css'],
  imports: [FormsModule, DatePipe, HeaderComponent, SidebarComponent, FrogComponent, GeometricCoverComponent],
})
export class AdminSolicitudesComponent implements OnInit {
  solicitudes: any[] = [];
  loading = false;
  error = false;
  filtro: string = 'pendiente';
  q = '';
  procesando: Record<string, boolean> = {};
  readonly estadoTxt = ESTADO;
  readonly filtros = [
    { id: 'pendiente', txt: 'Pendientes' }, { id: 'aceptada', txt: 'Aprobadas' }, { id: 'rechazada', txt: 'Rechazadas' }, { id: '', txt: 'Todas' },
  ];

  constructor(private solicitudService: SolicitudService, private alert: AlertService) {}

  ngOnInit(): void { this.cargar(); }

  get visibles(): any[] {
    const q = this.q.trim().toLowerCase();
    if (!q) return this.solicitudes;
    return this.solicitudes.filter(s =>
      [s.nombre, s.nombreArtistico, s.email, s.genero].some((v: string) => (v || '').toLowerCase().includes(q)));
  }

  cargar(): void {
    this.loading = true; this.error = false;
    this.solicitudService.listar(this.filtro || undefined).subscribe({
      next: (data) => { this.solicitudes = data; this.loading = false; },
      error: () => { this.loading = false; this.error = true; },
    });
  }

  setFiltro(f: string): void { this.filtro = f; this.cargar(); }

  nombreMostrado(s: any): string { return s.nombreArtistico || s.nombre; }

  /** Etiqueta corta de un enlace: el dominio sin "www." */
  etiquetaEnlace(url: string): string {
    try { return new URL(url).hostname.replace(/^www\./, ''); } catch { return url; }
  }

  aceptar(s: any): void {
    this.procesando[s._id] = true;
    this.solicitudService.aceptar(s._id).subscribe({
      next: () => { this.alert.notify('success', `${this.nombreMostrado(s)} ahora es artista`); this.cargar(); },
      error: (err) => {
        this.procesando[s._id] = false;
        if (err?.status === 409) { this.alert.notify('info', 'Esta solicitud ya estaba resuelta'); this.cargar(); return; }
        this.alert.error('Error', err?.error?.message || 'No se pudo aprobar.');
      },
    });
  }

  async rechazar(s: any): Promise<void> {
    const motivo = await this.alert.promptOptional(`Rechazar a ${this.nombreMostrado(s)}`, 'Motivo (opcional)', 'Rechazar');
    if (motivo === null) return;
    this.procesando[s._id] = true;
    this.solicitudService.rechazar(s._id, motivo).subscribe({
      next: () => { this.alert.notify('info', `Solicitud de ${this.nombreMostrado(s)} rechazada`); this.cargar(); },
      error: (err) => {
        this.procesando[s._id] = false;
        if (err?.status === 409) { this.alert.notify('info', 'Esta solicitud ya estaba resuelta'); this.cargar(); return; }
        this.alert.error('Error', err?.error?.message || 'No se pudo rechazar.');
      },
    });
  }
}
