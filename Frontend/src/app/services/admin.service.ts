import { Injectable } from '@angular/core';
import { HttpClient, HttpHeaders, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment';

export interface Tarjeta { valor: number; serie: number[]; delta: number | null }
export interface Resumen {
  enLinea: Tarjeta; escuchando: Tarjeta;
  usuarios: Tarjeta & { hoy: number };
  artistas: Tarjeta & { aprobados: number; pendientes: number };
  canciones: Tarjeta & { auralis: number; audius: number };
  reproduccionesHoy: Tarjeta; playlists: Tarjeta; solicitudesPendientes: Tarjeta;
}
export interface EnVivo { enLinea: number; escuchando: number; sonando: { clave: string; titulo: string; cantante: string; imagen: string; fuente: string; oyentes: number }[] }
export interface PuntoActividad { fecha: string; reproducciones: number; usuariosActivos: number }
export interface Top {
  canciones: { clave: string; fuente: string; titulo: string; cantante: string; imagen: string; reproducciones: number }[];
  artistas: { nombre: string; reproducciones: number }[];
  generos: { nombre: string; reproducciones: number }[];
}
export interface Pagina<T> { items: T[]; total: number; pagina: number; paginas: number }
export interface UsuarioAdmin {
  _id: string; nombre: string; email: string; avatar: string | null; rol: 'usuario' | 'cantante' | 'administrador';
  plan: 'free' | 'premium'; estado: 'en_linea' | 'desconectado' | 'suspendido'; suspendido: boolean; suspendidoMotivo: string; createdAt: string;
}
export interface CancionAdmin {
  _id: string; titulo: string; album: string; genero: string; imagen: string; fileUrl: string; plays: number;
  estado: 'publicada' | 'revision' | 'oculta'; createdAt: string; cantante: { _id: string; cantante: string } | null;
}
export interface ReporteAdmin {
  _id: string; tipo: 'cancion' | 'perfil' | 'playlist'; objetivoId: string; objetivoNombre: string; motivo: string; detalle: string;
  estado: 'pendiente' | 'descartado' | 'resuelto'; accion: string; createdAt: string; reportadoPor?: { _id: string; nombre: string };
}
export interface GeneroAdmin { nombre: string; canciones: number; registrado: boolean }
export interface ActividadReciente { tipo: 'registro' | 'cancion' | 'solicitud' | 'reporte'; actor: string; texto: string; fecha: string }

type Consulta = Record<string, string | number | undefined | null>;

@Injectable({ providedIn: 'root' })
export class AdminService {
  private api = `${environment.apiUrl}/Api/admin`;
  constructor(private http: HttpClient) {}

  private headers(): HttpHeaders {
    return new HttpHeaders({ Authorization: `Bearer ${localStorage.getItem('user_token') || ''}` });
  }
  private params(q: Consulta = {}): HttpParams {
    let p = new HttpParams();
    for (const [k, v] of Object.entries(q)) if (v !== undefined && v !== null && v !== '') p = p.set(k, String(v));
    return p;
  }
  private get<T>(ruta: string, q?: Consulta): Observable<T> { return this.http.get<T>(`${this.api}/${ruta}`, { headers: this.headers(), params: this.params(q) }); }

  resumen() { return this.get<Resumen>('resumen'); }
  enVivo() { return this.get<EnVivo>('en-vivo'); }
  actividad(dias: 7 | 30 | 90) { return this.get<PuntoActividad[]>('actividad', { dias }); }
  top() { return this.get<Top>('top'); }
  reciente() { return this.get<ActividadReciente[]>('reciente'); }

  usuarios(q: Consulta) { return this.get<Pagina<UsuarioAdmin>>('usuarios', q); }
  cambiarRol(id: string, rol: string) { return this.http.patch(`${this.api}/usuarios/${id}/rol`, { rol }, { headers: this.headers() }); }
  cambiarPlan(id: string, plan: string) { return this.http.patch(`${this.api}/usuarios/${id}/plan`, { plan }, { headers: this.headers() }); }
  suspender(id: string, motivo = '') { return this.http.patch(`${this.api}/usuarios/${id}/suspender`, { motivo }, { headers: this.headers() }); }
  reactivar(id: string) { return this.http.patch(`${this.api}/usuarios/${id}/reactivar`, {}, { headers: this.headers() }); }

  canciones(q: Consulta) { return this.get<Pagina<CancionAdmin>>('canciones', q); }
  editarCancion(id: string, cambios: Partial<Pick<CancionAdmin, 'titulo' | 'album' | 'genero' | 'estado'>>) {
    return this.http.patch(`${this.api}/canciones/${id}`, cambios, { headers: this.headers() });
  }
  eliminarCancion(id: string) { return this.http.delete(`${this.api}/canciones/${id}`, { headers: this.headers() }); }

  reportes(estado?: string) { return this.get<ReporteAdmin[]>('reportes', { estado }); }
  resolverReporte(id: string, accion: 'descartar' | 'ocultar' | 'suspender') {
    return this.http.patch<ReporteAdmin>(`${this.api}/reportes/${id}`, { accion }, { headers: this.headers() });
  }

  generos() { return this.get<GeneroAdmin[]>('generos'); }
  crearGenero(nombre: string) { return this.http.post(`${this.api}/generos`, { nombre }, { headers: this.headers() }); }
  renombrarGenero(actual: string, nuevo: string) {
    return this.http.put(`${this.api}/generos`, { nombre: nuevo }, { headers: this.headers(), params: this.params({ nombre: actual }) });
  }
  borrarGenero(nombre: string) { return this.http.delete(`${this.api}/generos`, { headers: this.headers(), params: this.params({ nombre }) }); }
}
