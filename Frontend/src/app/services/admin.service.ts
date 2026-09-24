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

