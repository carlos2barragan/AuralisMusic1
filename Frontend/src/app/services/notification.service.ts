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

  cargar(): Observable<Notificacion[]> {
    return this.http.get<{ items: Notificacion[] }>(this.api, { headers: this.headers() }).pipe(
      tap(r => this.recibir(r.items)),
      switchMap(r => of(r.items)),
      catchError(() => { this.cargandoS.next(false); return of([] as Notificacion[]); }),
    );
  }

  private recibir(items: Notificacion[]): void {
    if (!this.primeraCarga) {
      items.filter(n => !this.conocidas.has(n._id) && !n.leida).reverse().forEach(n => this.nuevaS.next(n));
    }
    items.forEach(n => this.conocidas.add(n._id));
    this.primeraCarga = false;
    this.itemsS.next(items);
    this.cargandoS.next(false);
  }

  /** Cambia el estado en pantalla al instante y lo confirma con el servidor (si falla, se revierte). */
  marcarLeida(n: Notificacion): void {
    if (n.leida) return;
    this.reemplazar(n._id, { leida: true });
    this.http.patch(`${this.api}/${n._id}/leida`, {}, { headers: this.headers() }).pipe(
      catchError(() => { this.reemplazar(n._id, { leida: false }); return of(null); }),
    ).subscribe();
  }

  marcarTodas(): void {
    const antes = this.itemsS.value;
    if (!antes.some(n => !n.leida)) return;
    this.itemsS.next(antes.map(n => ({ ...n, leida: true })));
    this.http.patch(`${this.api}/leer-todas`, {}, { headers: this.headers() }).pipe(
      catchError(() => { this.itemsS.next(antes); return of(null); }),
    ).subscribe();
  }

  eliminar(n: Notificacion): void {
    const antes = this.itemsS.value;
    this.itemsS.next(antes.filter(x => x._id !== n._id));
    this.http.delete(`${this.api}/${n._id}`, { headers: this.headers() }).pipe(
      catchError(() => { this.itemsS.next(antes); return of(null); }),
    ).subscribe();
  }

  private reemplazar(id: string, cambios: Partial<Notificacion>): void {
    this.itemsS.next(this.itemsS.value.map(n => (n._id === id ? { ...n, ...cambios } : n)));
  }

  ngOnDestroy(): void { this.detener(); }
}
