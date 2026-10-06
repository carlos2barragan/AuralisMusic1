import { Component, ElementRef, HostListener, ViewChild } from '@angular/core';
import { AsyncPipe } from '@angular/common';
import { Router, RouterLink } from '@angular/router';
import { Observable } from 'rxjs';
import { map } from 'rxjs/operators';
import { GeometricCoverComponent } from '../geometric-cover/geometric-cover.component';
import { NotificationService } from '../../services/notification.service';
import { Notificacion, etiquetaContador, haceTiempo, iconoDe } from '../../utils/notif-utils';

/** Campana de la barra superior con su panel flotante de 380 px. */
@Component({
  selector: 'app-notification-menu',
  standalone: true,
  imports: [AsyncPipe, RouterLink, GeometricCoverComponent],
  templateUrl: './notification-menu.component.html',
  styleUrls: ['./notification-menu.component.css'],
})
export class NotificationMenuComponent {
  abierto = false;
  @ViewChild('boton') boton?: ElementRef<HTMLButtonElement>;
  @ViewChild('panel') panel?: ElementRef<HTMLElement>;

  items$: Observable<Notificacion[]>;
  recientes$: Observable<Notificacion[]>;
  noLeidas$: Observable<number>;
  cargando$: Observable<boolean>;

  etiqueta = etiquetaContador;
  hace = (iso: string) => haceTiempo(iso);
  icono = iconoDe;

  constructor(private notis: NotificationService, private router: Router, private host: ElementRef<HTMLElement>) {
    this.items$ = this.notis.items$;
    this.recientes$ = this.items$.pipe(map(l => l.slice(0, 5)));
    this.noLeidas$ = this.items$.pipe(map(l => l.filter(n => !n.leida).length));
    this.cargando$ = this.notis.cargando$;
  }

  alternar(): void {
    this.abierto = !this.abierto;
    if (this.abierto) setTimeout(() => this.panel?.nativeElement.querySelector<HTMLElement>('button, a')?.focus());
  }

  cerrar(devolverFoco = false): void {
    this.abierto = false;
    if (devolverFoco) this.boton?.nativeElement.focus();
  }

  abrir(n: Notificacion): void {
    this.notis.marcarLeida(n);
    this.cerrar();
    this.router.navigate(['/notificaciones']);
  }

  marcarTodas(): void { this.notis.marcarTodas(); }

  @HostListener('document:keydown.escape')
  onEscape(): void { if (this.abierto) this.cerrar(true); }

  @HostListener('document:click', ['$event'])
  onClickFuera(e: MouseEvent): void {
    if (this.abierto && !this.host.nativeElement.contains(e.target as Node)) this.cerrar();
  }
}
