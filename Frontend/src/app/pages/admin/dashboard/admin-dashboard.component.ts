import { Component, OnDestroy, OnInit } from '@angular/core';
import { NgClass, NgTemplateOutlet } from '@angular/common';
import { RouterLink } from '@angular/router';
import { Subscription, interval } from 'rxjs';
import { HeaderComponent } from '../../../components/header/header.component';
import { SidebarComponent } from '../../../components/sidebar/sidebar.component';
import { GeometricCoverComponent } from '../../../components/geometric-cover/geometric-cover.component';
import { SparklineComponent, LineChartComponent, HBarsComponent } from '../../../components/charts/charts.component';
import { FrogComponent } from '../../../components/frog/frog.component';
import { CountUpDirective } from '../../../directives/count-up.directive';
import { ActividadReciente, AdminService, EnVivo, PuntoActividad, Resumen, Tarjeta, Top } from '../../../services/admin.service';
import { haceTiempo } from '../../../utils/notif-utils';

interface Metrica {
  clave: string; etiqueta: string; tarjeta: Tarjeta; nota?: string; color: string; en_vivo?: boolean; link?: string; comparable: boolean;
}

@Component({
  standalone: true,
  selector: 'app-admin-dashboard',
  imports: [HeaderComponent, SidebarComponent, GeometricCoverComponent, SparklineComponent, LineChartComponent, HBarsComponent, FrogComponent, CountUpDirective, RouterLink, NgClass, NgTemplateOutlet],
  templateUrl: './admin-dashboard.component.html',
  styleUrls: ['./admin-dashboard.component.css'],
})
export class AdminDashboardComponent implements OnInit, OnDestroy {
  resumen: Resumen | null = null;
  vivo: EnVivo | null = null;
  actividad: PuntoActividad[] = [];
  dias: 7 | 30 | 90 = 7;
  top: Top | null = null;
  reciente: ActividadReciente[] = [];
  cargando = true;
  cargandoActividad = true;
  error = false;
  ultimaActualizacion = 0;
  metricas: Metrica[] = [];
  readonly hace = (iso: string) => haceTiempo(iso);
  private sub = new Subscription();

  constructor(private admin: AdminService) {}

  ngOnInit(): void {
    this.cargarTodo();
    // Datos en vivo cada 15 s; el resto cada minuto.
    this.sub.add(interval(15_000).subscribe(() => { if (!document.hidden) this.cargarVivo(); }));
    this.sub.add(interval(60_000).subscribe(() => { if (!document.hidden) this.cargarResumen(); }));
  }

  ngOnDestroy(): void { this.sub.unsubscribe(); }

  cargarTodo(): void {
    this.cargando = true; this.error = false;
    this.cargarResumen(); this.cargarVivo(); this.cargarActividad();
    this.admin.top().subscribe({ next: t => this.top = t, error: () => this.error = true });
    this.admin.reciente().subscribe({ next: r => this.reciente = r, error: () => this.error = true });
  }

  cargarResumen(): void {
    this.admin.resumen().subscribe({
      next: r => { this.resumen = r; this.metricas = this.construir(r); this.cargando = false; },
      error: () => { this.cargando = false; this.error = true; },
    });
  }

  cargarVivo(): void {
    this.admin.enVivo().subscribe({
      next: v => {
        this.vivo = v; this.ultimaActualizacion = Date.now();
        // La tarjeta en vivo sigue el último dato sin esperar al resumen.
        if (this.resumen) { this.resumen.enLinea.valor = v.enLinea; this.resumen.escuchando.valor = v.escuchando; this.metricas = this.construir(this.resumen); }
      },
      error: () => {},
    });
  }

  cargarActividad(): void {
    this.cargandoActividad = true;
    this.admin.actividad(this.dias).subscribe({
      next: a => { this.actividad = a; this.cargandoActividad = false; },
      error: () => { this.cargandoActividad = false; },
    });
  }

  elegirDias(d: 7 | 30 | 90): void { this.dias = d; this.cargarActividad(); }

  private construir(r: Resumen): Metrica[] {
    return [
      { clave: 'enLinea', etiqueta: 'En línea ahora', tarjeta: r.enLinea, color: '#6EE7B7', en_vivo: true, comparable: false },
      { clave: 'escuchando', etiqueta: 'Escuchando ahora', tarjeta: r.escuchando, color: '#6EE7B7', en_vivo: true, comparable: false },
      { clave: 'usuarios', etiqueta: 'Usuarios totales', tarjeta: r.usuarios, nota: `${r.usuarios.hoy} nuevos hoy`, color: '#9C8CFF', comparable: true },
      { clave: 'artistas', etiqueta: 'Artistas', tarjeta: r.artistas, nota: `${r.artistas.aprobados} aprobados · ${r.artistas.pendientes} pendientes`, color: '#9C8CFF', comparable: true },
      { clave: 'canciones', etiqueta: 'Canciones totales', tarjeta: r.canciones, nota: `${r.canciones.auralis} en Auralis · ${r.canciones.audius} de Audius escuchadas aquí`, color: '#9C8CFF', comparable: true },
      { clave: 'plays', etiqueta: 'Reproducciones de hoy', tarjeta: r.reproduccionesHoy, color: '#F2C894', comparable: true },
      { clave: 'playlists', etiqueta: 'Playlists creadas', tarjeta: r.playlists, color: '#9C8CFF', comparable: true },
      { clave: 'pendientes', etiqueta: 'Solicitudes pendientes', tarjeta: r.solicitudesPendientes, color: '#FF7A59', link: '/admin/solicitudes', comparable: true },
    ];
  }

  textoDelta(m: Metrica): string {
    if (!m.comparable) return 'Dato en vivo';
    const d = m.tarjeta.delta;
    if (d === null) return 'Sin datos de la semana pasada';
    return `${d > 0 ? '▲' : d < 0 ? '▼' : '='} ${Math.abs(d)}% vs semana pasada`;
  }
  claseDelta(m: Metrica): string {
    const d = m.tarjeta.delta;
    if (!m.comparable || d === null || d === 0) return 'neutral';
    return d > 0 ? 'up' : 'down';
  }
}
