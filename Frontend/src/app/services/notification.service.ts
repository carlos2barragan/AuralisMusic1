import { Injectable, OnDestroy } from '@angular/core';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { BehaviorSubject, Observable, Subject, of, Subscription, timer } from 'rxjs';
import { catchError, filter, switchMap, tap } from 'rxjs/operators';
import { environment } from '../../environments/environment';
import { AuthService } from './auth.service';
import { Notificacion } from '../utils/notif-utils';

const POLL_MS = 15_000;

/**
 * Notificaciones del usuario. Consulta el servidor cada 15 s y avisa de las nuevas (toast).
 * El servidor ya respeta las preferencias del usuario, aquí no se vuelve a filtrar.
 */
@Injectable({ providedIn: 'root' })
export class NotificationService implements OnDestroy {
  private api = `${environment.apiUrl}/Api/notificaciones`;
  private itemsS = new BehaviorSubject<Notificacion[]>([]);
  private cargandoS = new BehaviorSubject<boolean>(true);
  private nuevaS = new Subject<Notificacion>();
  private conocidas = new Set<string>();
  private primeraCarga = true;
  private poll?: Subscription;

  items$ = this.itemsS.asObservable();
  cargando$ = this.cargandoS.asObservable();
  /** Se emite cada vez que llega una notificación que el usuario aún no había visto. */
  nueva$ = this.nuevaS.asObservable();

  constructor(private http: HttpClient, private auth: AuthService) {
    this.auth.isLogged$.subscribe(logged => (logged ? this.iniciar() : this.detener()));
  }

  get noLeidas(): number { return this.itemsS.value.filter(n => !n.leida).length; }

  private headers(): HttpHeaders {
    return new HttpHeaders({ Authorization: `Bearer ${this.auth.getToken() || ''}` });
  }

  iniciar(): void {
    if (this.poll) return;
    this.poll = timer(0, POLL_MS).pipe(
      filter(() => this.auth.isLogged() && !document.hidden),
      switchMap(() => this.cargar()),
    ).subscribe();
  }

  detener(): void {
    this.poll?.unsubscribe();
    this.poll = undefined;
    this.itemsS.next([]);
    this.conocidas.clear();
    this.primeraCarga = true;
    this.cargandoS.next(true);
  }

