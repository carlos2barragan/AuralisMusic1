import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { BehaviorSubject } from 'rxjs';
import { environment } from '../../environments/environment';

const KEY = 'following';

/**
 * Artistas que sigue el usuario. Se guardan en este navegador (respuesta instantánea)
 * y se sincronizan con el servidor, que es quien avisa a los artistas de sus nuevos seguidores.
 */
@Injectable({ providedIn: 'root' })
export class FollowService {
  private http = inject(HttpClient, { optional: true });
  private subject = new BehaviorSubject<string[]>(this.load());
  following$ = this.subject.asObservable();

  has(id: string): boolean { return this.subject.value.includes(id); }

  toggle(id: string): void {
    if (!id) return;
    const siguiendo = !this.has(id);
    const next = siguiendo ? [...this.subject.value, id] : this.subject.value.filter(x => x !== id);
    this.subject.next(next);
    this.guardar(next);
    this.remoto(siguiendo ? 'post' : 'delete', id);
  }

  /** Une lo que ya había en el navegador con lo guardado en el servidor. */
  sincronizar(): void {
    if (!this.http || !localStorage.getItem('user_token')) return;
    this.http.get<string[]>(`${environment.apiUrl}/Api/seguir`, { headers: this.headers() }).subscribe({
      next: remotos => {
        const locales = this.subject.value;
        const union = [...new Set([...locales, ...(Array.isArray(remotos) ? remotos : [])])];
        locales.filter(id => !remotos.includes(id)).forEach(id => this.remoto('post', id));
        this.subject.next(union);
        this.guardar(union);
      },
      error: () => { /* sin conexión: se queda lo local */ },
    });
  }

  private remoto(metodo: 'post' | 'delete', id: string): void {
    if (!this.http || !localStorage.getItem('user_token')) return;
    const url = `${environment.apiUrl}/Api/seguir/${id}`;
    const peticion = metodo === 'post' ? this.http.post(url, {}, { headers: this.headers() }) : this.http.delete(url, { headers: this.headers() });
    peticion.subscribe({ error: () => { /* el estado local manda; se reintenta en la próxima sincronización */ } });
  }

  private headers(): HttpHeaders {
    return new HttpHeaders({ Authorization: `Bearer ${localStorage.getItem('user_token') || ''}` });
  }

  private guardar(ids: string[]): void {
    try { localStorage.setItem(KEY, JSON.stringify(ids)); } catch { /* sin almacenamiento */ }
  }

  private load(): string[] {
    try {
      const raw = JSON.parse(localStorage.getItem(KEY) || '[]');
      return Array.isArray(raw) ? raw.filter(x => typeof x === 'string') : [];
    } catch { return []; }
  }
}
