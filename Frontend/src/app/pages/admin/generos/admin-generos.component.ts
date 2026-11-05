import { Component, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { HeaderComponent } from '../../../components/header/header.component';
import { SidebarComponent } from '../../../components/sidebar/sidebar.component';
import { FrogComponent } from '../../../components/frog/frog.component';
import { AdminService, GeneroAdmin } from '../../../services/admin.service';
import { AlertService } from '../../../services/alert.service';

@Component({
  standalone: true,
  selector: 'app-admin-generos',
  imports: [HeaderComponent, SidebarComponent, FrogComponent, FormsModule],
  templateUrl: './admin-generos.component.html',
  styleUrls: ['./admin-generos.component.css'],
})
export class AdminGenerosComponent implements OnInit {
  generos: GeneroAdmin[] = [];
  cargando = true; error = false;
  nuevo = '';
  creando = false;
  trabajando = new Set<string>();

  constructor(private admin: AdminService, private alert: AlertService) {}

  ngOnInit(): void { this.cargar(); }

  cargar(): void {
    this.cargando = true; this.error = false;
    this.admin.generos().subscribe({
      next: g => { this.generos = g; this.cargando = false; },
      error: () => { this.cargando = false; this.error = true; },
    });
  }

  crear(): void {
    const nombre = this.nuevo.trim();
    if (!nombre || this.creando) return;
    this.creando = true;
    this.admin.crearGenero(nombre).subscribe({
      next: () => { this.creando = false; this.nuevo = ''; this.alert.notify('success', 'Género creado'); this.cargar(); },
      error: e => { this.creando = false; this.alert.error('No se pudo crear', e?.error?.message || 'Inténtalo de nuevo.'); },
    });
  }

  async editar(g: GeneroAdmin): Promise<void> {
    const nuevo = await this.alert.prompt(`Editar “${g.nombre}”`, 'Nuevo nombre', 'Guardar');
    if (!nuevo || nuevo === g.nombre) return;
    this.trabajando.add(g.nombre);
    this.admin.renombrarGenero(g.nombre, nuevo).subscribe({
      next: () => { this.trabajando.delete(g.nombre); this.alert.notify('success', 'Género actualizado'); this.cargar(); },
      error: e => { this.trabajando.delete(g.nombre); this.alert.error('No se pudo editar', e?.error?.message || 'Inténtalo de nuevo.'); },
    });
  }

  async borrar(g: GeneroAdmin): Promise<void> {
    const detalle = g.canciones
      ? `${g.canciones} ${g.canciones === 1 ? 'canción quedará' : 'canciones quedarán'} sin género. No se borra ninguna canción.`
      : 'No hay canciones con este género.';
    const ok = await this.alert.confirm(`¿Borrar “${g.nombre}”?`, detalle, 'Sí, borrar');
    if (!ok.isConfirmed) return;
    this.trabajando.add(g.nombre);
    this.admin.borrarGenero(g.nombre).subscribe({
      next: () => { this.trabajando.delete(g.nombre); this.alert.notify('success', 'Género borrado'); this.cargar(); },
      error: e => { this.trabajando.delete(g.nombre); this.alert.error('No se pudo borrar', e?.error?.message || 'Inténtalo de nuevo.'); },
    });
  }
}
