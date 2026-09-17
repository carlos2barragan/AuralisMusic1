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

