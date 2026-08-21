import mongoose from "mongoose";
import Usuario from "../Modelos/usuariosModelos.js";
import Cantante from "../Modelos/cantanteModelos.js";
import Canciones from "../Modelos/cancionesModelos.js";
import Playlist from "../Modelos/playlistModelos.js";
import Solicitud from "../Modelos/solicitudModelos.js";
import Reporte from "../Modelos/reporteModelos.js";
import Genero from "../Modelos/generoModelos.js";
import Reproduccion from "../Modelos/reproduccionModelos.js";
import { notificar, usuarioDeCantante } from "../servicios/notificaciones.js";
import { idsEnLinea, resumenEnVivo, historialMuestras, desconectar } from "../servicios/presencia.js";
import { marcarSuspendido, quitarSuspension } from "../servicios/suspendidos.js";

const DIA = 86_400_000;
const idValido = (id) => mongoose.Types.ObjectId.isValid(id);
const escapar = (s) => String(s).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const ROLES = ["usuario", "cantante", "administrador"];

const diaUTC = (t) => new Date(Math.floor(t / DIA) * DIA);
const clave = (d) => d.toISOString().slice(0, 10);

/** Conteos por día de los últimos `dias` días (el último elemento es hoy), con los días vacíos en 0. */
export async function serieDiaria(Modelo, { dias, campo = "createdAt", porId = false, match = {}, ahora = Date.now() }) {
  const desde = new Date(diaUTC(ahora).getTime() - (dias - 1) * DIA);
  const filtro = porId
    ? { ...match, _id: { $gte: mongoose.Types.ObjectId.createFromTime(Math.floor(desde.getTime() / 1000)) } }
    : { ...match, [campo]: { $gte: desde } };
  const fecha = porId ? { $toDate: "$_id" } : `$${campo}`;
  const filas = await Modelo.aggregate([
    { $match: filtro },
    { $group: { _id: { $dateToString: { format: "%Y-%m-%d", date: fecha } }, n: { $sum: 1 } } },
  ]);
  const mapa = new Map(filas.map((f) => [f._id, f.n]));
  return Array.from({ length: dias }, (_, i) => mapa.get(clave(new Date(desde.getTime() + i * DIA))) || 0);
}

export const suma = (a) => a.reduce((x, y) => x + y, 0);

/** Cambio porcentual respecto a la semana anterior; null si no hay base para comparar. */
export function variacion(actual, anterior) {
  if (!anterior) return null;
  return Math.round(((actual - anterior) / anterior) * 100);
}

function tarjetaSemanal(serie14, valor) {
  const ult = serie14.slice(7);
  return { valor, serie: ult, delta: variacion(suma(ult), suma(serie14.slice(0, 7))) };
}

/* ───────── Panel general ───────── */
export const resumen = async (req, res) => {
  try {
    const ahora = Date.now();
    const vivo = resumenEnVivo(ahora);
    const [
      usuariosTotal, aprobados, pendientes, cancionesAuralis, audiusDistintas, playlistsTotal,
      sUsuarios, sArtistas, sCanciones, sPlays, sPlaylists, sSolicitudes,
    ] = await Promise.all([
      Usuario.countDocuments(),
      Usuario.countDocuments({ rol: "cantante" }),
      Solicitud.countDocuments({ estado: "pendiente" }),
      Canciones.countDocuments(),
      Reproduccion.distinct("clave", { fuente: "audius" }).then((l) => l.length),
      Playlist.countDocuments(),
      serieDiaria(Usuario, { dias: 14 }),
      serieDiaria(Solicitud, { dias: 14, campo: "updatedAt", match: { estado: "aceptada" } }),
      serieDiaria(Canciones, { dias: 14 }),
      serieDiaria(Reproduccion, { dias: 14, campo: "fecha" }),
      serieDiaria(Playlist, { dias: 14, porId: true }),
      serieDiaria(Solicitud, { dias: 14 }),
    ]);

    const muestras = historialMuestras().slice(-30);
    res.json({
      enLinea: { valor: vivo.enLinea, serie: muestras.map((m) => m.enLinea), delta: null },
      escuchando: { valor: vivo.escuchando, serie: muestras.map((m) => m.escuchando), delta: null },
      usuarios: { ...tarjetaSemanal(sUsuarios, usuariosTotal), hoy: sUsuarios[13] },
      artistas: { ...tarjetaSemanal(sArtistas, aprobados), aprobados, pendientes },
      canciones: { ...tarjetaSemanal(sCanciones, cancionesAuralis + audiusDistintas), auralis: cancionesAuralis, audius: audiusDistintas },
      reproduccionesHoy: { valor: sPlays[13], serie: sPlays.slice(7), delta: variacion(sPlays[13], sPlays[6]) },
      playlists: tarjetaSemanal(sPlaylists, playlistsTotal),
      solicitudesPendientes: tarjetaSemanal(sSolicitudes, pendientes),
    });
  } catch (e) {
    console.error("Error en resumen de administración:", e);
    res.status(500).json({ message: "Error al obtener el resumen" });
  }
};

export const enVivo = (req, res) => {
  const vivo = resumenEnVivo();
  res.json({ ...vivo, serie: historialMuestras().slice(-30) });
};

export const actividad = async (req, res) => {
  try {
    const dias = [7, 30, 90].includes(Number(req.query.dias)) ? Number(req.query.dias) : 7;
    const ahora = Date.now();
    const desde = new Date(diaUTC(ahora).getTime() - (dias - 1) * DIA);
    const [plays, activos] = await Promise.all([
      serieDiaria(Reproduccion, { dias, campo: "fecha", ahora }),
      Reproduccion.aggregate([
        { $match: { fecha: { $gte: desde } } },
        { $group: { _id: { d: { $dateToString: { format: "%Y-%m-%d", date: "$fecha" } }, u: "$usuario" } } },
        { $group: { _id: "$_id.d", n: { $sum: 1 } } },
      ]),
    ]);
    const mapa = new Map(activos.map((a) => [a._id, a.n]));
    res.json(plays.map((reproducciones, i) => {
      const fecha = clave(new Date(desde.getTime() + i * DIA));
      return { fecha, reproducciones, usuariosActivos: mapa.get(fecha) || 0 };
    }));
  } catch (e) {
    res.status(500).json({ message: "Error al obtener la actividad" });
  }
};

export const top = async (req, res) => {
  try {
    const desde = new Date(Date.now() - 7 * DIA);
    const base = { $match: { fecha: { $gte: desde } } };
    const [canciones, artistas, generos] = await Promise.all([
      Reproduccion.aggregate([base,
        { $group: { _id: { fuente: "$fuente", clave: "$clave" }, titulo: { $first: "$titulo" }, cantante: { $first: "$cantante" }, imagen: { $first: "$imagen" }, reproducciones: { $sum: 1 } } },
        { $sort: { reproducciones: -1 } }, { $limit: 10 }]),
      Reproduccion.aggregate([base, { $match: { cantante: { $ne: "" } } },
        { $group: { _id: "$cantante", reproducciones: { $sum: 1 } } }, { $sort: { reproducciones: -1 } }, { $limit: 5 }]),
      Reproduccion.aggregate([base, { $match: { genero: { $ne: "" } } },
        { $group: { _id: "$genero", reproducciones: { $sum: 1 } } }, { $sort: { reproducciones: -1 } }, { $limit: 8 }]),
    ]);
    res.json({
      canciones: canciones.map((c) => ({ clave: c._id.clave, fuente: c._id.fuente, titulo: c.titulo, cantante: c.cantante, imagen: c.imagen, reproducciones: c.reproducciones })),
      artistas: artistas.map((a) => ({ nombre: a._id, reproducciones: a.reproducciones })),
      generos: generos.map((g) => ({ nombre: g._id, reproducciones: g.reproducciones })),
    });
  } catch (e) {
    res.status(500).json({ message: "Error al obtener los rankings" });
  }
};

export const reciente = async (req, res) => {
  try {
    const [usuarios, canciones, solicitudes, reportes] = await Promise.all([
      Usuario.find().sort({ createdAt: -1 }).limit(8).select("nombre createdAt"),
      Canciones.find().sort({ _id: -1 }).limit(8).populate("cantante", "cantante").select("titulo album cantante createdAt"),
      Solicitud.find().sort({ createdAt: -1 }).limit(8).select("nombre nombreArtistico createdAt"),
      Reporte.find().sort({ createdAt: -1 }).limit(8).select("tipo objetivoNombre createdAt"),
    ]);
    const items = [
      ...usuarios.map((u) => ({ tipo: "registro", actor: u.nombre, texto: "se registró", fecha: u.createdAt })),
      ...canciones.map((c) => ({ tipo: "cancion", actor: c.cantante?.cantante || "Un artista", texto: `subió “${c.titulo || c.album || "una canción"}”`, fecha: c.createdAt || c._id.getTimestamp() })),
      ...solicitudes.map((s) => ({ tipo: "solicitud", actor: s.nombreArtistico || s.nombre, texto: "pidió ser artista", fecha: s.createdAt })),
      ...reportes.map((r) => ({ tipo: "reporte", actor: "Reporte", texto: `sobre ${r.tipo} “${r.objetivoNombre}”`, fecha: r.createdAt })),
    ].filter((i) => i.fecha).sort((a, b) => new Date(b.fecha) - new Date(a.fecha)).slice(0, 15);
    res.json(items);
  } catch (e) {
    res.status(500).json({ message: "Error al obtener la actividad reciente" });
  }
};

/* ───────── Usuarios ───────── */
