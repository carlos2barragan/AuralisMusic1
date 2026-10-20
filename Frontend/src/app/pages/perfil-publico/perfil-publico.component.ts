import { Component, OnInit } from '@angular/core';
import { DatePipe } from '@angular/common';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { HeaderComponent } from '../../components/header/header.component';
import { SidebarComponent } from '../../components/sidebar/sidebar.component';
import { GeometricCoverComponent } from '../../components/geometric-cover/geometric-cover.component';
import { environment } from '../../../environments/environment';

interface PerfilPublico { _id: string; nombre: string; avatar?: string; rol?: string; miembroDesde?: string; cantanteId?: string | null; privado: boolean }

/** Perfil público de otro usuario (solo nombre, foto, rol y antigüedad; nunca el correo). */
@Component({
  standalone: true,
  selector: 'app-perfil-publico',
  imports: [HeaderComponent, SidebarComponent, GeometricCoverComponent, RouterLink, DatePipe],
  template: `
    <app-header></app-header>
    <app-sidebar></app-sidebar>
    <main class="main-content page-wrap pp">
      @if (cargando) {
        <div class="card"><span class="skeleton av"></span><span class="skeleton ln"></span></div>
      } @else if (!perfil) {
        <div class="card empty"><h1 class="page-title">No encontramos este perfil</h1><a routerLink="/home">Volver al inicio</a></div>
      } @else {
        <section class="card">
          <div class="av"><app-cover [src]="perfil.avatar || ''" [seed]="perfil._id" [alt]="'Foto de ' + perfil.nombre"></app-cover></div>
          <div>
            <h1 class="page-title">{{ perfil.nombre }}</h1>
            @if (perfil.privado) { <p class="muted">Este perfil es privado.</p> }
            @else {
              <p class="muted">{{ perfil.rol === 'cantante' ? 'Artista' : perfil.rol === 'administrador' ? 'Administrador' : 'Oyente' }} · en Auralis desde {{ perfil.miembroDesde | date:'MMMM y' }}</p>
              @if (perfil.cantanteId) { <a class="cta" [routerLink]="['/artist', perfil.cantanteId]">Ver su música</a> }
            }
          </div>
        </section>
      }
    </main>`,
  styles: [`
    .card { display: flex; align-items: center; gap: 24px; padding: 28px; background: var(--surface); border: 1px solid var(--line); border-radius: 24px; max-width: 640px; }
    .card.empty { flex-direction: column; align-items: flex-start; }
    .av { width: 112px; height: 112px; border-radius: 50%; overflow: hidden; flex: none; }
    .muted { margin: 6px 0 0; color: var(--muted); }
    .cta { display: inline-flex; margin-top: 16px; height: 42px; align-items: center; padding: 0 20px; border-radius: 999px; background: var(--accent); color: var(--on-accent); font-weight: 700; text-decoration: none; }
    .ln { height: 20px; width: 220px; border-radius: 8px; }
    @media (max-width: 560px) { .card { flex-direction: column; text-align: center; } }
  `],
})
export class PerfilPublicoComponent implements OnInit {
  perfil: PerfilPublico | null = null;
  cargando = true;
  constructor(private route: ActivatedRoute, private http: HttpClient) {}

  ngOnInit(): void {
    const id = this.route.snapshot.paramMap.get('id');
    const headers = new HttpHeaders({ Authorization: `Bearer ${localStorage.getItem('user_token') || ''}` });
    this.http.get<PerfilPublico>(`${environment.apiUrl}/Api/perfil/${id}`, { headers }).subscribe({
      next: p => { this.perfil = p; this.cargando = false; },
      error: () => { this.perfil = null; this.cargando = false; },
    });
  }
}
