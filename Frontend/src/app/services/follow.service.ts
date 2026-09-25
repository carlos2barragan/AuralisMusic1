import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { BehaviorSubject } from 'rxjs';
import { environment } from '../../environments/environment';

const KEY = 'following';

/** Artistas que sigue el usuario (se guarda en este navegador). */
@Injectable({ providedIn: 'root' })
export class FollowService {
  private subject = new BehaviorSubject<string[]>(this.load());
  following$ = this.subject.asObservable();

  has(id: string): boolean { return this.subject.value.includes(id); }

  toggle(id: string): void {
    if (!id) return;
    const next = this.has(id) ? this.subject.value.filter(x => x !== id) : [...this.subject.value, id];
    this.subject.next(next);
    try { localStorage.setItem(KEY, JSON.stringify(next)); } catch { /* sin almacenamiento */ }
  }

  private load(): string[] {
    try {
      const raw = JSON.parse(localStorage.getItem(KEY) || '[]');
      return Array.isArray(raw) ? raw.filter(x => typeof x === 'string') : [];
    } catch { return []; }
  }
}
