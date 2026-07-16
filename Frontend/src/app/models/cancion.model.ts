/** Crédito obligatorio de una canción que viene de Audius. */
export interface AudiusCredit {
  artistName: string;
  artistUrl: string;
  trackUrl: string;
}

export interface Cancion {
  _id: string;
  titulo: string;
  cantante: {
    _id: string;
    cantante: string;
    avatar?: string;
  };
  album: string;
  genero: string;
  imagen: string;
  fileUrl: string;
  plays: number;
  /** Duración en segundos, si se conoce. */
  duracion?: number;
  /** Solo canciones de Audius: indica el origen y guarda el crédito al artista. */
  fuente?: 'audius';
  audius?: AudiusCredit;
}
