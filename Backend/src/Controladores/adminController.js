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
const ORDEN_USUARIOS = ["nombre", "email", "rol", "plan", "createdAt"];

function paginacion(q, maximo = 100) {
  const limite = Math.min(Math.max(parseInt(q.limit, 10) || 10, 1), maximo);
  const pagina = Math.max(parseInt(q.page, 10) || 1, 1);
  return { limite, pagina, saltar: (pagina - 1) * limite };
}

export const listarUsuarios = async (req, res) => {
  try {
    const { q, rol, plan, estado, desde, hasta, sort, dir } = req.query;
    const filtro = {};
    if (q) { const r = new RegExp(escapar(String(q).slice(0, 80)), "i"); filtro.$or = [{ nombre: r }, { email: r }]; }
    if (ROLES.includes(rol)) filtro.rol = rol;
    if (["free", "premium"].includes(plan)) filtro.plan = plan;
    if (desde || hasta) {
      filtro.createdAt = {};
      if (desde && !isNaN(Date.parse(desde))) filtro.createdAt.$gte = new Date(desde);
      if (hasta && !isNaN(Date.parse(hasta))) filtro.createdAt.$lte = new Date(new Date(hasta).getTime() + DIA - 1);
      if (!Object.keys(filtro.createdAt).length) delete filtro.createdAt;
    }
    const conectados = idsEnLinea();
    if (estado === "suspendido") filtro.suspendido = true;
    if (estado === "en_linea") { filtro.suspendido = { $ne: true }; filtro._id = { $in: conectados }; }
    if (estado === "desconectado") { filtro.suspendido = { $ne: true }; filtro._id = { $nin: conectados }; }

    const { limite, pagina, saltar } = paginacion(req.query);
    const campo = ORDEN_USUARIOS.includes(sort) ? sort : "createdAt";
    const orden = { [campo]: dir === "asc" ? 1 : -1, _id: 1 };
    const [items, total] = await Promise.all([
      Usuario.find(filtro).collation({ locale: "es" }).sort(orden).skip(saltar).limit(limite).select("nombre email avatar rol plan suspendido suspendidoMotivo createdAt"),
      Usuario.countDocuments(filtro),
    ]);
    const enLinea = new Set(conectados);
    res.json({
      items: items.map((u) => ({
        _id: u._id, nombre: u.nombre, email: u.email, avatar: u.avatar, rol: u.rol, plan: u.plan, createdAt: u.createdAt,
        suspendido: !!u.suspendido, suspendidoMotivo: u.suspendidoMotivo || "",
        estado: u.suspendido ? "suspendido" : enLinea.has(String(u._id)) ? "en_linea" : "desconectado",
      })),
      total, pagina, paginas: Math.max(Math.ceil(total / limite), 1),
    });
  } catch (e) {
    console.error("Error al listar usuarios:", e);
    res.status(500).json({ message: "Error al listar los usuarios" });
  }
};

async function cargarUsuarioObjetivo(req, res) {
  if (!idValido(req.params.id)) { res.status(400).json({ message: "ID no válido" }); return null; }
  const u = await Usuario.findById(req.params.id);
  if (!u) { res.status(404).json({ message: "Usuario no encontrado" }); return null; }
  return u;
}

export const cambiarRol = async (req, res) => {
  try {
    const u = await cargarUsuarioObjetivo(req, res); if (!u) return;
    const { rol } = req.body || {};
    if (!ROLES.includes(rol)) return res.status(400).json({ message: "Rol no válido" });
    if (String(u._id) === String(req.usuario.id)) return res.status(400).json({ message: "No puedes cambiar tu propio rol" });
    if (u.rol === rol) return res.json({ message: "Sin cambios", usuario: { _id: u._id, rol: u.rol } });
    u.rol = rol;
    await u.save();
    if (rol === "cantante") {
      const existente = await Cantante.findOne({ cantante: u.nombre });
      if (!existente) await new Cantante({ cantante: u.nombre, canciones: [], avatar: u.avatar || null, usuario: u._id }).save();
      else if (!existente.usuario) { existente.usuario = u._id; await existente.save(); }
    }
    await notificar(u._id, { tipo: "sistema", actor: "Auralis", texto: `cambió tu rol a ${rol === "cantante" ? "Artista" : rol === "administrador" ? "Administrador" : "Oyente"}` });
    res.json({ message: "Rol actualizado", usuario: { _id: u._id, rol: u.rol } });
  } catch (e) { res.status(500).json({ message: "Error al cambiar el rol" }); }
};

export const cambiarPlan = async (req, res) => {
  try {
    const u = await cargarUsuarioObjetivo(req, res); if (!u) return;
    const { plan } = req.body || {};
    if (!["free", "premium"].includes(plan)) return res.status(400).json({ message: "Plan no válido" });
    u.plan = plan; await u.save();
    await notificar(u._id, { tipo: "plan", actor: "Auralis", texto: `cambió tu plan a ${plan === "premium" ? "Premium" : "Free"}` });
    res.json({ message: "Plan actualizado", usuario: { _id: u._id, plan: u.plan } });
  } catch (e) { res.status(500).json({ message: "Error al cambiar el plan" }); }
};

/** Suspende a un usuario: bloquea el login y los tokens que ya tenía. */
export async function suspenderUsuarioPorId(id, motivo, quienId) {
  const u = await Usuario.findById(id);
  if (!u) return { codigo: 404, message: "Usuario no encontrado" };
  if (String(u._id) === String(quienId)) return { codigo: 400, message: "No puedes suspenderte a ti mismo" };
  if (u.rol === "administrador") return { codigo: 400, message: "No se puede suspender a un administrador" };
  u.suspendido = true; u.suspendidoMotivo = String(motivo || "").trim().slice(0, 200);
  await u.save();
  marcarSuspendido(u._id); desconectar(u._id);
  return { codigo: 200, usuario: u };
}

export const suspender = async (req, res) => {
  try {
    if (!idValido(req.params.id)) return res.status(400).json({ message: "ID no válido" });
    const r = await suspenderUsuarioPorId(req.params.id, req.body?.motivo, req.usuario.id);
    if (r.codigo !== 200) return res.status(r.codigo).json({ message: r.message });
    res.json({ message: "Usuario suspendido", usuario: { _id: r.usuario._id, suspendido: true } });
  } catch (e) { res.status(500).json({ message: "Error al suspender al usuario" }); }
};

export const reactivar = async (req, res) => {
  try {
    const u = await cargarUsuarioObjetivo(req, res); if (!u) return;
    u.suspendido = false; u.suspendidoMotivo = ""; await u.save();
    quitarSuspension(u._id);
    await notificar(u._id, { tipo: "sistema", actor: "Auralis", texto: "reactivó tu cuenta", detalle: "Ya puedes volver a usar Auralis." });
    res.json({ message: "Usuario reactivado", usuario: { _id: u._id, suspendido: false } });
  } catch (e) { res.status(500).json({ message: "Error al reactivar al usuario" }); }
};

/* ───────── Canciones ───────── */
const ORDEN_CANCIONES = ["titulo", "genero", "plays", "estado", "createdAt"];

export const listarCanciones = async (req, res) => {
  try {
    const { q, estado, sort, dir } = req.query;
    const filtro = {};
    if (["publicada", "revision", "oculta"].includes(estado)) filtro.estado = estado;
    if (q) {
      const r = new RegExp(escapar(String(q).slice(0, 80)), "i");
      const artistas = await Cantante.find({ cantante: r }).select("_id");
      filtro.$or = [{ titulo: r }, { album: r }, { genero: r }, { cantante: { $in: artistas.map((a) => a._id) } }];
    }
    const { limite, pagina, saltar } = paginacion(req.query);
    const campo = ORDEN_CANCIONES.includes(sort) ? sort : "createdAt";
    const [items, total] = await Promise.all([
      Canciones.find(filtro).collation({ locale: "es" }).sort({ [campo]: dir === "asc" ? 1 : -1, _id: 1 }).skip(saltar).limit(limite).populate("cantante", "cantante"),
      Canciones.countDocuments(filtro),
    ]);
    res.json({
      items: items.map((c) => ({
        // Las canciones antiguas pueden no tener título ni fecha: se usa el álbum y la fecha implícita del ID.
        _id: c._id, titulo: c.titulo || c.album || "Sin título", album: c.album || "", genero: c.genero || "", imagen: c.imagen || "", fileUrl: c.fileUrl,
        plays: c.plays || 0, estado: c.estado || "publicada", createdAt: c.createdAt || c._id.getTimestamp(),
        cantante: c.cantante ? { _id: c.cantante._id, cantante: c.cantante.cantante } : null,
      })),
      total, pagina, paginas: Math.max(Math.ceil(total / limite), 1),
    });
  } catch (e) {
    console.error("Error al listar canciones:", e);
    res.status(500).json({ message: "Error al listar las canciones" });
  }
};

export const editarCancion = async (req, res) => {
  try {
    if (!idValido(req.params.id)) return res.status(400).json({ message: "ID no válido" });
    const c = await Canciones.findById(req.params.id);
    if (!c) return res.status(404).json({ message: "Canción no encontrada" });
    const { titulo, album, genero, estado } = req.body || {};
    if (titulo !== undefined) { if (!String(titulo).trim()) return res.status(400).json({ message: "El título no puede estar vacío" }); c.titulo = String(titulo).trim().slice(0, 150); }
    if (album !== undefined) c.album = String(album).trim().slice(0, 150);
    if (genero !== undefined) c.genero = String(genero).trim().slice(0, 60);
    const estadoAnterior = c.estado || "publicada";
    if (estado !== undefined) {
      if (!["publicada", "revision", "oculta"].includes(estado)) return res.status(400).json({ message: "Estado no válido" });
      c.estado = estado;
    }
    await c.save();
    if (estado === "publicada" && estadoAnterior !== "publicada") {
      const cantante = await Cantante.findById(c.cantante);
      const dueno = await usuarioDeCantante(cantante);
      if (dueno) await notificar(dueno._id, {
        tipo: "cancion_publicada", actor: "Auralis", texto: `publicó tu canción “${c.titulo}”`, imagen: c.imagen || "",
        datos: { cancionId: String(c._id), cantanteId: String(c.cantante) },
      });
    }
    res.json({ message: "Canción actualizada", cancion: c });
  } catch (e) { res.status(500).json({ message: "Error al actualizar la canción" }); }
};

export const eliminarCancion = async (req, res) => {
  try {
    if (!idValido(req.params.id)) return res.status(400).json({ message: "ID no válido" });
    const c = await Canciones.findByIdAndDelete(req.params.id);
    if (!c) return res.status(404).json({ message: "Canción no encontrada" });
    await Promise.all([
      Cantante.updateMany({ canciones: c._id }, { $pull: { canciones: c._id } }),
      Playlist.updateMany({ canciones: c._id }, { $pull: { canciones: c._id } }),
    ]);
    res.json({ message: "Canción eliminada" });
  } catch (e) { res.status(500).json({ message: "Error al eliminar la canción" }); }
};

/* ───────── Reportes ───────── */
export const listarReportes = async (req, res) => {
  try {
    const filtro = ["pendiente", "descartado", "resuelto"].includes(req.query.estado) ? { estado: req.query.estado } : {};
    const items = await Reporte.find(filtro).sort({ createdAt: -1 }).limit(200).populate("reportadoPor", "nombre");
    res.json(items);
  } catch (e) { res.status(500).json({ message: "Error al listar los reportes" }); }
};

export const resolverReporte = async (req, res) => {
  try {
    if (!idValido(req.params.id)) return res.status(400).json({ message: "ID no válido" });
    const r = await Reporte.findById(req.params.id);
    if (!r) return res.status(404).json({ message: "Reporte no encontrado" });
    if (r.estado !== "pendiente") return res.status(409).json({ message: "Este reporte ya fue resuelto" });
    const { accion } = req.body || {};

    if (accion === "descartar") {
      r.estado = "descartado";
    } else if (accion === "ocultar") {
      if (r.tipo !== "cancion") return res.status(400).json({ message: "Solo se pueden ocultar canciones" });
      const c = await Canciones.findByIdAndUpdate(r.objetivoId, { estado: "oculta" });
      if (!c) return res.status(404).json({ message: "La canción ya no existe" });
      r.estado = "resuelto";
    } else if (accion === "suspender") {
      let usuarioId = null;
      if (r.tipo === "perfil") usuarioId = r.objetivoId;
      if (r.tipo === "playlist") usuarioId = (await Playlist.findById(r.objetivoId).select("creadoPor"))?.creadoPor;
      if (r.tipo === "cancion") {
        const c = await Canciones.findById(r.objetivoId).select("cantante");
        const cantante = c && await Cantante.findById(c.cantante);
          usuarioId = (await usuarioDeCantante(cantante))?._id;
      }
      if (!usuarioId) return res.status(404).json({ message: "No encontramos al usuario de ese contenido" });
      const s = await suspenderUsuarioPorId(usuarioId, `Reporte: ${r.motivo}`, req.usuario.id);
      if (s.codigo !== 200) return res.status(s.codigo).json({ message: s.message });
      r.estado = "resuelto";
    } else {
      return res.status(400).json({ message: "Acción no válida" });
    }
    r.accion = accion; r.resueltoPor = req.usuario.id;
    await r.save();
    res.json(r);
  } catch (e) {
    console.error("Error al resolver reporte:", e);
    res.status(500).json({ message: "Error al resolver el reporte" });
  }
};

/* ───────── Géneros ───────── */
const limpiarNombre = (v) => String(v ?? "").trim().replace(/\s+/g, " ").slice(0, 40);
const exacto = (n) => new RegExp(`^${escapar(n)}$`, "i");

export const listarGeneros = async (req, res) => {
  try {
    const [registrados, usados] = await Promise.all([
      Genero.find().select("nombre"),
      Canciones.aggregate([{ $match: { genero: { $nin: [null, ""] } } }, { $group: { _id: { $toLower: { $trim: { input: "$genero" } } }, n: { $sum: 1 }, nombre: { $first: "$genero" } } }]),
    ]);
    const mapa = new Map();
    usados.forEach((u) => mapa.set(u._id, { nombre: u.nombre.trim(), canciones: u.n, registrado: false }));
    registrados.forEach((g) => {
      const k = g.nombre.toLowerCase();
      mapa.set(k, { nombre: g.nombre, canciones: mapa.get(k)?.canciones || 0, registrado: true });
    });
    res.json([...mapa.values()].sort((a, b) => b.canciones - a.canciones || a.nombre.localeCompare(b.nombre, "es")));
  } catch (e) { res.status(500).json({ message: "Error al listar los géneros" }); }
};

export const crearGenero = async (req, res) => {
  try {
    const nombre = limpiarNombre(req.body?.nombre);
    if (!nombre) return res.status(400).json({ message: "Escribe el nombre del género" });
    if (await Genero.findOne({ nombre: exacto(nombre) })) return res.status(409).json({ message: "Ese género ya existe" });
    const g = await Genero.create({ nombre });
    res.status(201).json(g);
  } catch (e) { res.status(500).json({ message: "Error al crear el género" }); }
};

export const renombrarGenero = async (req, res) => {
  try {
    const actual = limpiarNombre(req.query.nombre);
    const nuevo = limpiarNombre(req.body?.nombre);
    if (!actual || !nuevo) return res.status(400).json({ message: "Indica el género y el nuevo nombre" });
    const choque = nuevo.toLowerCase() !== actual.toLowerCase() && await Genero.findOne({ nombre: exacto(nuevo) });
    if (choque) return res.status(409).json({ message: "Ya existe un género con ese nombre" });
    await Genero.findOneAndUpdate({ nombre: exacto(actual) }, { nombre: nuevo }, { upsert: true });
    const r = await Canciones.updateMany({ genero: exacto(actual) }, { genero: nuevo });
    res.json({ message: "Género actualizado", canciones: r.modifiedCount ?? 0 });
  } catch (e) { res.status(500).json({ message: "Error al editar el género" }); }
};

export const borrarGenero = async (req, res) => {
  try {
    const nombre = limpiarNombre(req.query.nombre);
    if (!nombre) return res.status(400).json({ message: "Indica el género" });
    await Genero.deleteOne({ nombre: exacto(nombre) });
    const r = await Canciones.updateMany({ genero: exacto(nombre) }, { genero: "" });
    res.json({ message: "Género eliminado", canciones: r.modifiedCount ?? 0 });
  } catch (e) { res.status(500).json({ message: "Error al borrar el género" }); }
};
