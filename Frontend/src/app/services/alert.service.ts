import { Injectable } from '@angular/core';
import Swal, { SweetAlertIcon, SweetAlertResult } from 'sweetalert2';

@Injectable({ providedIn: 'root' })
export class AlertService {

  private base = Swal.mixin({
    background: '#17161F',
    color: '#FFFFFF',
    confirmButtonColor: '#9C8CFF',
    cancelButtonColor: '#1C1B25',
    iconColor: '#9C8CFF',
    backdrop: 'rgba(5,5,16,0.7)',
    customClass: {
      popup: 'aur-popup',
      confirmButton: 'aur-btn-confirm',
      cancelButton: 'aur-btn-cancel',
      title: 'aur-title',
      htmlContainer: 'aur-text',
    },
  });

  private toast = Swal.mixin({
    toast: true,
    position: 'top-end',
    showConfirmButton: false,
    timer: 3200,
    timerProgressBar: true,
    background: '#1C1B25',
    color: '#FFFFFF',
    customClass: { popup: 'aur-toast' },
  });

  success(title: string, text?: string): Promise<SweetAlertResult> {
    return this.base.fire({ icon: 'success', title, text });
  }

  error(title: string, text?: string): Promise<SweetAlertResult> {
    return this.base.fire({ icon: 'error', title, text });
  }

  warning(title: string, text?: string): Promise<SweetAlertResult> {
    return this.base.fire({ icon: 'warning', title, text });
  }

  info(title: string, text?: string): Promise<SweetAlertResult> {
    return this.base.fire({ icon: 'info', title, text });
  }

  confirm(title: string, text: string, confirmText = 'Confirmar'): Promise<SweetAlertResult> {
    return this.base.fire({
      icon: 'question',
      title,
      text,
      showCancelButton: true,
      confirmButtonText: confirmText,
      cancelButtonText: 'Cancelar',
    });
  }

  /** Pide un texto al usuario; devuelve el valor escrito o null si cancela. */
  async prompt(title: string, placeholder: string, confirmText = 'Crear'): Promise<string | null> {
    const r = await this.base.fire({
      title,
      input: 'text',
      inputPlaceholder: placeholder,
      showCancelButton: true,
      confirmButtonText: confirmText,
      cancelButtonText: 'Cancelar',
      inputValidator: v => (v && v.trim() ? null : 'Escribe un nombre'),
    });
    return r.isConfirmed && typeof r.value === 'string' ? r.value.trim() : null;
  }

  /** Como prompt, pero el texto es opcional: devuelve '' si lo deja vacío y null si cancela. */
  async promptOptional(title: string, placeholder: string, confirmText = 'Confirmar'): Promise<string | null> {
    const r = await this.base.fire({
      title,
      input: 'text',
      inputPlaceholder: placeholder,
      showCancelButton: true,
      confirmButtonText: confirmText,
      cancelButtonText: 'Cancelar',
    });
    return r.isConfirmed ? String(r.value ?? '').trim() : null;
  }
  loading(title: string, text = ''): void {
    this.base.fire({
      title,
      text,
      allowOutsideClick: false,
      didOpen: () => Swal.showLoading(),
    });
  }

  close(): void {
    Swal.close();
  }

  notify(icon: SweetAlertIcon, title: string): void {
    this.toast.fire({ icon, title });
  }

  artistWelcome(nombre: string): Promise<SweetAlertResult> {
    return Swal.fire({
      background: '#17161F',
      color: '#FFFFFF',
      confirmButtonColor: '#9C8CFF',
      backdrop: 'rgba(5,5,16,0.7)',
      allowOutsideClick: false,
      showConfirmButton: true,
      confirmButtonText: 'Empezar a crear',
      customClass: {
        popup: 'aur-welcome-popup',
        confirmButton: 'aur-welcome-btn',
      },
      html: `
        <div class="aur-welcome-body">
          <h2 class="aur-welcome-title">Ya eres artista, ${nombre}</h2>
          <p class="aur-welcome-sub">Aceptamos tu solicitud. Desde ahora puedes subir tu música a <span class="aur-brand">Auralis</span> y ver cómo la escucha la gente.</p>
        </div>
      `,
      didOpen: () => {
        const style = document.createElement('style');
        style.textContent = `
          .aur-welcome-popup { border-radius: 18px !important; border: 1px solid #2C2B36 !important; padding: 8px 8px 24px !important; max-width: 440px !important; font-family: 'Inter', system-ui, sans-serif !important; }
          .aur-welcome-body { padding: 24px 24px 8px; text-align: left; }
          .aur-welcome-title { font-size: 26px; font-weight: 800; line-height: 1.2; color: #FFFFFF; margin: 0 0 12px; }
          .aur-welcome-sub { font-size: 15px; color: #A1A1B5; line-height: 1.6; margin: 0 0 8px; }
          .aur-brand { color: #9C8CFF; font-weight: 700; }
          .aur-welcome-btn { margin-top: 8px !important; padding: 12px 28px !important; border-radius: 999px !important; font-size: 15px !important; font-weight: 700 !important; background: linear-gradient(135deg,#9C8CFF,#9C8CFF) !important; box-shadow: 0 0 24px rgba(156, 140, 255,0.45) !important; }
        `;
        document.head.appendChild(style);
      },
    });
  }
}
