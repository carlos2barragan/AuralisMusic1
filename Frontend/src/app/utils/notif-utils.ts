export type NotifTipo =
  | 'lanzamiento' | 'cancion_publicada' | 'logro' | 'seguidor' | 'playlist_add'
  | 'solicitud_artista' | 'solicitud_resuelta' | 'reporte' | 'sistema' | 'plan';

export interface Notificacion {
  _id: string;
  tipo: NotifTipo;
  actor: string;
  texto: string;
  detalle: string;
  imagen: string;
  datos: Record<string, any>;
  leida: boolean;
  createdAt: string;
}

export type Categoria = 'lanzamientos' | 'artistas' | 'misCanciones' | 'sistema' | 'admin';

const CATEGORIA: Record<NotifTipo, Categoria> = {
  lanzamiento: 'lanzamientos',
  seguidor: 'artistas', solicitud_resuelta: 'artistas',
  cancion_publicada: 'misCanciones', logro: 'misCanciones', playlist_add: 'misCanciones',
  sistema: 'sistema', plan: 'sistema',
  solicitud_artista: 'admin', reporte: 'admin',
};

export const categoriaDe = (n: Pick<Notificacion, 'tipo'>): Categoria => CATEGORIA[n.tipo] ?? 'sistema';

/** "9+" cuando hay más de nueve sin leer. */
export const etiquetaContador = (n: number): string => (n > 9 ? '9+' : String(n));

/** Hora relativa corta: "ahora", "hace 5 min", "hace 3 h", "hace 2 d", o la fecha si pasó más de una semana. */
export function haceTiempo(iso: string, ahora: number = Date.now()): string {
  const t = new Date(iso).getTime();
  if (isNaN(t)) return '';
  const s = Math.max(0, Math.floor((ahora - t) / 1000));
  if (s < 45) return 'ahora';
  const m = Math.floor(s / 60);
  if (m < 60) return `hace ${Math.max(m, 1)} min`;
  const h = Math.floor(m / 60);
  if (h < 24) return `hace ${h} h`;
  const d = Math.floor(h / 24);
  if (d < 7) return `hace ${d} d`;
  return new Date(t).toLocaleDateString('es', { day: 'numeric', month: 'short' });
}

export type Grupo = 'Hoy' | 'Ayer' | 'Esta semana' | 'Antes';
export const GRUPOS: Grupo[] = ['Hoy', 'Ayer', 'Esta semana', 'Antes'];

/** Agrupa por día natural local: hoy, ayer, últimos 7 días y el resto. */
export function grupoDe(iso: string, ahora: Date = new Date()): Grupo {
  const d = new Date(iso);
  const inicio = (x: Date) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
  const dias = Math.round((inicio(ahora) - inicio(d)) / 86_400_000);
  if (dias <= 0) return 'Hoy';
  if (dias === 1) return 'Ayer';
  if (dias < 7) return 'Esta semana';
  return 'Antes';
}

export function agrupar<T extends { createdAt: string }>(items: T[], ahora: Date = new Date()): { grupo: Grupo; items: T[] }[] {
  const mapa = new Map<Grupo, T[]>();
  for (const it of items) {
    const g = grupoDe(it.createdAt, ahora);
    mapa.set(g, [...(mapa.get(g) ?? []), it]);
  }
  return GRUPOS.filter(g => mapa.has(g)).map(g => ({ grupo: g, items: mapa.get(g)! }));
}

const ICONOS: Record<NotifTipo, string> = {
  lanzamiento: 'M9 18V5l12-2v13M9 18a3 3 0 11-6 0 3 3 0 016 0zM21 16a3 3 0 11-6 0 3 3 0 016 0z',
  cancion_publicada: 'M22 11.08V12a10 10 0 11-5.93-9.14M22 4L12 14.01l-3-3',
  logro: 'M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z',
  seguidor: 'M16 21v-2a4 4 0 00-4-4H6a4 4 0 00-4 4v2M9 11a4 4 0 100-8 4 4 0 000 8zM20 8v6M23 11h-6',
  playlist_add: 'M3 6h13M3 12h13M3 18h7M19 15v6M16 18h6',
  solicitud_artista: 'M12 1a3 3 0 00-3 3v8a3 3 0 006 0V4a3 3 0 00-3-3zM19 10v2a7 7 0 01-14 0v-2M12 19v4',
  solicitud_resuelta: 'M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10zM9 12l2 2 4-4',
  reporte: 'M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1zM4 22v-7',
  sistema: 'M12 22a10 10 0 100-20 10 10 0 000 20zM12 16v-4M12 8h.01',
  plan: 'M6 3h12l4 6-10 12L2 9l4-6z',
};
export const iconoDe = (tipo: NotifTipo): string => ICONOS[tipo] ?? ICONOS.sistema;
