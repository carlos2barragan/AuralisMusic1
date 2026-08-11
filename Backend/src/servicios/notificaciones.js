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
export async function notificar(usuarioId, datos) {
  try {
    if (!usuarioId) return null;
    const usuario = await Usuario.findById(usuarioId).select("config email nombre");
    if (!usuario || !aceptaTipo(usuario, datos.tipo)) return null;
    const n = await Notificacion.create({ ...datos, usuario: usuario._id });
    if (usuario.config?.notifEmail) enviarCorreoNotificacion(usuario.email, datos);
    return n;
  } catch (e) {
    console.error("No se pudo crear la notificación:", e.message);
    return null;
  }
}

export async function notificarAdmins(datos) {
  try {
    const admins = await Usuario.find({ rol: "administrador", suspendido: { $ne: true } }).select("_id");
    return await Promise.all(admins.map((a) => notificar(a._id, datos)));
  } catch (e) {
    console.error("No se pudo avisar a los administradores:", e.message);
    return [];
  }
}

/** Usuario dueño de un perfil de cantante (vínculo directo o, en cuentas antiguas, por nombre). */
export async function usuarioDeCantante(cantante) {
  if (!cantante) return null;
  if (cantante.usuario) return Usuario.findById(cantante.usuario).select("_id nombre");
  return Usuario.findOne({ nombre: cantante.cantante, rol: "cantante" }).select("_id nombre");
}

export async function notificarSeguidores(cantanteId, datos) {
  try {
    const filas = await Seguimiento.find({ cantante: cantanteId }).select("seguidor");
    return await Promise.all(filas.map((f) => notificar(f.seguidor, datos)));
  } catch (e) {
    console.error("No se pudo avisar a los seguidores:", e.message);
    return [];
  }
}

export async function notificarDuenoDeCantante(cantanteId, datos, exceptoUsuarioId) {
  try {
    const cantante = await Cantante.findById(cantanteId);
    const dueno = await usuarioDeCantante(cantante);
    if (!dueno || String(dueno._id) === String(exceptoUsuarioId)) return null;
    return await notificar(dueno._id, datos);
  } catch (e) {
    console.error("No se pudo avisar al artista:", e.message);
    return null;
  }
}
