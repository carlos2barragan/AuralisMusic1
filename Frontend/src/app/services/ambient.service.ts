import { Injectable } from '@angular/core';
import { SongService } from './song.service';
import { coverUrl, songSeed } from '../utils/song-utils';

const FALLBACK = ['#E8735A', '#F2C894', '#8DB596', '#B9A7D9', '#2F6F73', '#9C8CFF'];

/** Color dominante de un conjunto de píxeles RGBA, favoreciendo los tonos saturados y evitando negros/blancos. */
export function dominantColor(data: Uint8ClampedArray): string | null {
  let r = 0, g = 0, b = 0, w = 0;
  for (let i = 0; i < data.length; i += 4) {
    const R = data[i], G = data[i + 1], B = data[i + 2], A = data[i + 3];
    if (A < 200) continue;
    const max = Math.max(R, G, B), min = Math.min(R, G, B);
    const light = (max + min) / 510;
    if (light < 0.12 || light > 0.92) continue;
    const sat = max === 0 ? 0 : (max - min) / max;
    const weight = 0.1 + sat * sat;
    r += R * weight; g += G * weight; b += B * weight; w += weight;
  }
  if (!w) return null;
  r /= w; g /= w; b /= w;
  // Portadas oscuras darían un brillo casi invisible: se sube el tono sin cambiar su matiz.
  const peak = Math.max(r, g, b);
  const k = peak < 170 ? 170 / peak : 1;
  return `rgb(${Math.round(Math.min(255, r * k))}, ${Math.round(Math.min(255, g * k))}, ${Math.round(Math.min(255, b * k))})`;
}

/**
 * Color ambiente: toma el color dominante de la portada que suena y lo publica en --ambient
 * (la transición de 800 ms la hace el CSS). Si la imagen no se puede leer (CORS) o no existe,
 * usa un color estable derivado de la canción.
 */
@Injectable({ providedIn: 'root' })
export class AmbientService {
  constructor(private songs: SongService) {
    this.songs.currentSong$.subscribe(song => {
      if (!song) return;
      const url = coverUrl(song);
      const seedColor = this.fromSeed(songSeed(song));
      if (!url) { this.set(seedColor); return; }
      this.fromImage(url).then(c => this.set(c || seedColor));
    });
  }

  private set(color: string): void {
    document.documentElement.style.setProperty('--ambient', color);
  }

  private fromSeed(seed: string): string {
    let h = 0;
    for (let i = 0; i < seed.length; i++) h = (Math.imul(h, 31) + seed.charCodeAt(i)) >>> 0;
    return FALLBACK[h % FALLBACK.length];
  }

  private fromImage(url: string): Promise<string | null> {
    return new Promise(resolve => {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => {
        try {
          const c = document.createElement('canvas');
          c.width = c.height = 24;
          const ctx = c.getContext('2d');
          if (!ctx) return resolve(null);
          ctx.drawImage(img, 0, 0, 24, 24);
          resolve(dominantColor(ctx.getImageData(0, 0, 24, 24).data));
        } catch { resolve(null); }
      };
      img.onerror = () => resolve(null);
      setTimeout(() => resolve(null), 4000); // si la imagen no llega, se usa el color de respaldo
      // Parámetro aparte: así esta petición CORS no se mezcla en la caché con la <img> normal de la interfaz.
      img.src = url + (url.includes('?') ? '&' : '?') + 'ambient=1';
    });
  }
}
