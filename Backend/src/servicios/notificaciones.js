import Notificacion from "../Modelos/notificacionModelos.js";
import Usuario from "../Modelos/usuariosModelos.js";
import Seguimiento from "../Modelos/seguimientoModelos.js";
import Cantante from "../Modelos/cantanteModelos.js";
import { enviarCorreoNotificacion } from "./correo.js";

// Cada tipo pertenece a una categoría que el usuario puede silenciar en Configuración.
export const CATEGORIA_DE_TIPO = {
  lanzamiento: "lanzamientos",
  seguidor: "artistas",
  solicitud_resuelta: "artistas",
  cancion_publicada: "misCanciones",
  logro: "misCanciones",
  playlist_add: "misCanciones",
  sistema: "sistema",
  plan: "sistema",
  solicitud_artista: "admin",
  reporte: "admin",
};

export const TIPOS_DE_CATEGORIA = (categoria) =>
  Object.entries(CATEGORIA_DE_TIPO).filter(([, c]) => c === categoria).map(([t]) => t);

/** ¿Este usuario quiere recibir este tipo? Los avisos de administración siempre llegan. */
export function aceptaTipo(usuario, tipo) {
  const categoria = CATEGORIA_DE_TIPO[tipo];
  if (categoria === "admin") return true;
  const cfg = usuario?.config || {};
  if (cfg.notificaciones === false) return false;
  return cfg.notifTipos?.[categoria] !== false;
}

/** Crea la notificación respetando las preferencias. Nunca lanza: un aviso no debe romper la acción original. */
