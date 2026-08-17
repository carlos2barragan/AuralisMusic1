import mongoose from "mongoose";
import Usuario from "../Modelos/usuariosModelos.js";
import Cantante from "../Modelos/cantanteModelos.js";
import Canciones from "../Modelos/cancionesModelos.js";
import Playlist from "../Modelos/playlistModelos.js";
import Seguimiento from "../Modelos/seguimientoModelos.js";
import Reporte from "../Modelos/reporteModelos.js";
import { notificar, notificarAdmins, usuarioDeCantante } from "../servicios/notificaciones.js";
import { latido } from "../servicios/presencia.js";

const idValido = (id) => mongoose.Types.ObjectId.isValid(id);
const recortar = (v, max) => String(v ?? "").trim().slice(0, max);

/* ───────── Seguir artistas ───────── */
export const misSeguidos = async (req, res) => {
  try {
    const filas = await Seguimiento.find({ seguidor: req.usuario.id }).select("cantante");
    res.json(filas.map((f) => String(f.cantante)));
  } catch (e) { res.status(500).json({ message: "Error al obtener los artistas seguidos" }); }
};

export const seguir = async (req, res) => {
  try {
    const { cantanteId } = req.params;
    if (!idValido(cantanteId)) return res.status(400).json({ message: "ID no válido" });
    const cantante = await Cantante.findById(cantanteId);
    if (!cantante) return res.status(404).json({ message: "Artista no encontrado" });

    const r = await Seguimiento.updateOne(
      { seguidor: req.usuario.id, cantante: cantanteId },
      { $setOnInsert: { seguidor: req.usuario.id, cantante: cantanteId } },
      { upsert: true });

    // Solo avisamos la primera vez, no si ya lo seguía.
    if (r.upsertedCount) {
      const dueno = await usuarioDeCantante(cantante);
      const yo = await Usuario.findById(req.usuario.id).select("nombre");
      if (dueno && String(dueno._id) !== String(req.usuario.id)) {
        await notificar(dueno._id, {
          tipo: "seguidor", actor: yo?.nombre || "Alguien", texto: "empezó a seguirte",
          datos: { usuarioId: String(req.usuario.id), cantanteId: String(cantante._id) },
        });
      }
    }
    res.status(r.upsertedCount ? 201 : 200).json({ siguiendo: true });
  } catch (e) { res.status(500).json({ message: "Error al seguir al artista" }); }
};

export const dejarDeSeguir = async (req, res) => {
  try {
    if (!idValido(req.params.cantanteId)) return res.status(400).json({ message: "ID no válido" });
    await Seguimiento.deleteOne({ seguidor: req.usuario.id, cantante: req.params.cantanteId });
    res.json({ siguiendo: false });
  } catch (e) { res.status(500).json({ message: "Error al dejar de seguir" }); }
};

/* ───────── Presencia ───────── */
export const registrarLatido = async (req, res) => {
  try {
    const { escuchando, cancion } = req.body || {};
    const c = cancion && typeof cancion === "object" ? {
      id: recortar(cancion.id, 60), titulo: recortar(cancion.titulo, 120), cantante: recortar(cancion.cantante, 120),
      imagen: recortar(cancion.imagen, 300), fuente: cancion.fuente === "audius" ? "audius" : "auralis",
    } : null;
    latido(req.usuario.id, { escuchando: !!escuchando && !!c?.titulo, cancion: c });
    res.status(204).end();
  } catch (e) { res.status(500).json({ message: "Error al registrar presencia" }); }
};

/* ───────── Reportes de contenido ───────── */
export const crearReporte = async (req, res) => {
  try {
    const { tipo, objetivoId, motivo, detalle } = req.body || {};
    if (!["cancion", "perfil", "playlist"].includes(tipo)) return res.status(400).json({ message: "Tipo de contenido no válido" });
    if (!idValido(objetivoId)) return res.status(400).json({ message: "ID no válido" });
    const motivoLimpio = recortar(motivo, 120);
    if (!motivoLimpio) return res.status(400).json({ message: "Indica el motivo del reporte" });

    let nombre = "";
    if (tipo === "cancion") { const c = await Canciones.findById(objetivoId).select("titulo album"); nombre = c?.titulo || c?.album; }
    if (tipo === "perfil") nombre = (await Usuario.findById(objetivoId).select("nombre"))?.nombre;
    if (tipo === "playlist") nombre = (await Playlist.findById(objetivoId).select("nombre"))?.nombre;
    if (!nombre) return res.status(404).json({ message: "No encontramos ese contenido" });

    const repetido = await Reporte.findOne({ tipo, objetivoId, reportadoPor: req.usuario.id, estado: "pendiente" });
    if (repetido) return res.status(409).json({ message: "Ya reportaste este contenido" });

    const reporte = await Reporte.create({
      tipo, objetivoId, objetivoNombre: nombre, motivo: motivoLimpio, detalle: recortar(detalle, 600), reportadoPor: req.usuario.id });
    const yo = await Usuario.findById(req.usuario.id).select("nombre");
    await notificarAdmins({
      tipo: "reporte", actor: yo?.nombre || "Un usuario", texto: `reportó ${tipo === "cancion" ? "la canción" : tipo === "perfil" ? "el perfil" : "la playlist"} “${nombre}”`,
      detalle: motivoLimpio, datos: { reporteId: String(reporte._id) },
    });
    res.status(201).json({ message: "Gracias, revisaremos el contenido", id: reporte._id });
  } catch (e) { res.status(500).json({ message: "Error al enviar el reporte" }); }
};

/* ───────── Perfil público (sin correo ni datos privados) ───────── */
export const perfilPublico = async (req, res) => {
  try {
    if (!idValido(req.params.id)) return res.status(400).json({ message: "ID no válido" });
    const u = await Usuario.findById(req.params.id).select("nombre avatar rol createdAt config suspendido");
    if (!u || u.suspendido) return res.status(404).json({ message: "Perfil no encontrado" });
    if (u.config?.perfilPublico === false) {
      return res.json({ _id: u._id, nombre: u.nombre, privado: true });
    }
    const cantante = u.rol === "cantante" ? await Cantante.findOne({ $or: [{ usuario: u._id }, { cantante: u.nombre }] }).select("_id") : null;
    res.json({ _id: u._id, nombre: u.nombre, avatar: u.avatar, rol: u.rol, miembroDesde: u.createdAt, cantanteId: cantante?._id || null, privado: false });
  } catch (e) { res.status(500).json({ message: "Error al obtener el perfil" }); }
};
