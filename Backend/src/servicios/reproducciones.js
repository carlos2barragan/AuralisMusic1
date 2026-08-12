import mongoose from "mongoose";
import Canciones from "../Modelos/cancionesModelos.js";
import Cantante from "../Modelos/cantanteModelos.js";
import Reproduccion from "../Modelos/reproduccionModelos.js";
import Notificacion from "../Modelos/notificacionModelos.js";
import { notificarDuenoDeCantante } from "./notificaciones.js";

export const HITO_REPRODUCCIONES = 1000;

/**
 * Guarda una reproducción para las estadísticas, suma a la canción si es de Auralis
 * y avisa al artista cuando la canción cruza las 1.000 reproducciones.
 * Nunca lanza: contar una reproducción no debe interrumpir la música.
 */
export async function registrarReproduccion(usuarioId, { cancionId, titulo, cantante, genero, imagen, fuente }) {
  try {
    const esAuralis = fuente !== "audius" && mongoose.Types.ObjectId.isValid(cancionId);
    await Reproduccion.create({
      usuario: usuarioId,
      fuente: esAuralis ? "auralis" : "audius",
      clave: String(cancionId || titulo || ""),
      titulo: titulo || "", cantante: cantante || "", genero: (genero || "").toLowerCase().trim(), imagen: imagen || "",
    });
    if (!esAuralis) return;

    const cancion = await Canciones.findByIdAndUpdate(cancionId, { $inc: { plays: 1 } }, { new: true });
    if (!cancion || cancion.plays !== HITO_REPRODUCCIONES) return;

    const yaAvisado = await Notificacion.exists({ tipo: "logro", "datos.cancionId": String(cancion._id) });
    if (yaAvisado) return;
    const artista = await Cantante.findById(cancion.cantante).select("cantante");
    await notificarDuenoDeCantante(cancion.cantante, {
      tipo: "logro", actor: "Tu canción", texto: `“${cancion.titulo || cancion.album}” llegó a 1.000 reproducciones`,
      detalle: "Gracias a quienes la escuchan.", imagen: cancion.imagen || "",
      datos: { cancionId: String(cancion._id), cantanteId: String(cancion.cantante), artista: artista?.cantante || "", plays: cancion.plays },
    });
  } catch (e) {
    console.error("No se pudo registrar la reproducción:", e.message);
  }
}
