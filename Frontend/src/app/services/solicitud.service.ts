import { Injectable } from '@angular/core';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { BehaviorSubject, Observable } from 'rxjs';
import { tap } from 'rxjs/operators';
import { environment } from '../../environments/environment';

@Injectable({ providedIn: 'root' })
export class SolicitudService {
  private apiUrl = `${environment.apiUrl}/Api/solicitudes`;

  private pend = new BehaviorSubject<number>(0);
  /** Número de solicitudes pendientes (insignia del menú de administración). */
  pendientes$ = this.pend.asObservable();
  constructor(private http: HttpClient) {}

  refrescarPendientes(): void {
    this.listar('pendiente').subscribe({ next: l => this.pend.next(Array.isArray(l) ? l.length : 0), error: () => {} });
  }
  private headers(): HttpHeaders {
    const token = localStorage.getItem('user_token') || '';
    return new HttpHeaders({ Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' });
  }

  enviar(userId: string, mensaje = '', extras: { nombreArtistico?: string; genero?: string; enlaces?: string[]; muestraUrl?: string } = {}): Observable<any> {
    return this.http.post(`${this.apiUrl}/${userId}`, { mensaje, ...extras }, { headers: this.headers() });
  }

  miSolicitud(userId: string): Observable<any> {
    return this.http.get(`${this.apiUrl}/usuario/${userId}`, { headers: this.headers() });
  }

  listar(estado?: string): Observable<any[]> {
    const params = estado ? `?estado=${estado}` : '';
    return this.http.get<any[]>(`${this.apiUrl}${params}`, { headers: this.headers() });
  }

  aceptar(solicitudId: string): Observable<any> {
    return this.http.patch(`${this.apiUrl}/${solicitudId}/aceptar`, {}, { headers: this.headers() }).pipe(tap(() => this.refrescarPendientes()));
  }

  rechazar(solicitudId: string, motivo = ''): Observable<any> {
    return this.http.patch(`${this.apiUrl}/${solicitudId}/rechazar`, { motivo }, { headers: this.headers() }).pipe(tap(() => this.refrescarPendientes()));
  }
}
