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

