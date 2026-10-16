import { Component, OnDestroy, OnInit } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { Subscription, combineLatest } from 'rxjs';
import { HeaderComponent } from '../../components/header/header.component';
import { SidebarComponent } from '../../components/sidebar/sidebar.component';
import { FrogComponent } from '../../components/frog/frog.component';
import { GeometricCoverComponent } from '../../components/geometric-cover/geometric-cover.component';
import { NotificationService } from '../../services/notification.service';
import { SongService } from '../../services/song.service';
import { SolicitudService } from '../../services/solicitud.service';
import { AlertService } from '../../services/alert.service';
import { Categoria, Notificacion, agrupar, categoriaDe, haceTiempo, iconoDe } from '../../utils/notif-utils';

type Pestana = 'todas' | Exclude<Categoria, 'admin'> | 'admin';
type Estado = 'procesando' | 'aprobada' | 'rechazada' | 'resuelta';

@Component({
  standalone: true,
  selector: 'app-notificaciones',
  imports: [HeaderComponent, SidebarComponent, FrogComponent, GeometricCoverComponent, RouterLink],
  templateUrl: './notificaciones.component.html',
  styleUrls: ['./notificaciones.component.css'],
})
export class NotificacionesComponent implements OnInit, OnDestroy {
  todas: Notificacion[] = [];
  cargando = true;
  pestana: Pestana = 'todas';
  esAdmin = false;
  saliendo = new Set<string>();
  estados = new Map<string, Estado>();
  grupos: { grupo: string; items: Notificacion[] }[] = [];
  private sub = new Subscription();

  readonly icono = iconoDe;
  readonly hace = (iso: string) => haceTiempo(iso);
  readonly confeti = Array.from({ length: 16 }, (_, i) => i);

  constructor(
    private notis: NotificationService,
    private songs: SongService,
    private solicitudes: SolicitudService,
    private alert: AlertService,
    private router: Router,
  ) {}

  get pestanas(): { id: Pestana; texto: string }[] {
    const base: { id: Pestana; texto: string }[] = [
      { id: 'todas', texto: 'Todas' }, { id: 'lanzamientos', texto: 'Lanzamientos' }, { id: 'artistas', texto: 'Artistas' },
      { id: 'misCanciones', texto: 'Mis canciones' }, { id: 'sistema', texto: 'Sistema' },
    ];
    return this.esAdmin ? [...base, { id: 'admin', texto: 'Administración' }] : base;
  }

  get noLeidas(): number { return this.todas.filter(n => !n.leida).length; }
  sinLeerEn(p: Pestana): number { return this.todas.filter(n => !n.leida && (p === 'todas' || categoriaDe(n) === p)).length; }

  ngOnInit(): void {
    try { this.esAdmin = JSON.parse(localStorage.getItem('user') || '{}').rol === 'administrador'; } catch { this.esAdmin = false; }
    this.sub.add(combineLatest([this.notis.items$, this.notis.cargando$]).subscribe(([items, cargando]) => {
      this.todas = items;
      this.cargando = cargando;
      this.recalcular();
    }));
    this.notis.cargar().subscribe();
  }

  ngOnDestroy(): void { this.sub.unsubscribe(); }

  elegir(p: Pestana): void { this.pestana = p; this.recalcular(); }

  teclaPestana(e: KeyboardEvent): void {
    const ids = this.pestanas.map(p => p.id);
    const i = ids.indexOf(this.pestana);
    const paso = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
    if (e.key === 'Home' || e.key === 'End' || paso) {
      e.preventDefault();
      const n = e.key === 'Home' ? 0 : e.key === 'End' ? ids.length - 1 : (i + paso + ids.length) % ids.length;
      this.elegir(ids[n]);
      setTimeout(() => document.getElementById('tab-' + ids[n])?.focus());
    }
  }

