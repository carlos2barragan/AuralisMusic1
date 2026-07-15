import { Cancion } from '../models/cancion.model';

const CLOUDINARY = 'https://res.cloudinary.com/dbt58u6ag/image/upload/v1740519430/';

/** Título legible: las canciones antiguas pueden venir sin `titulo`. */
export function songTitle(song: Partial<Cancion> | null | undefined): string {
  return song?.titulo?.trim() || song?.album?.trim() || 'Sin título';
}

export function songArtist(song: Partial<Cancion> | null | undefined): string {
  return song?.cantante?.cantante || 'Artista desconocido';
}

/** URL de portada, o cadena vacía si no hay (se pinta una portada geométrica). */
export function coverUrl(song: Partial<Cancion> | null | undefined): string {
  const img = song?.imagen;
  if (!img) return '';
  return img.startsWith('http') ? img : `${CLOUDINARY}${img}`;
}

/** Semilla estable para la portada geométrica y la onda. */
export function songSeed(song: Partial<Cancion> | null | undefined): string {
  return song?._id || songTitle(song);
}
