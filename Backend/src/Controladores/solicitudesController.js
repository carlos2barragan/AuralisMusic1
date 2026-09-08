import mongoose from "mongoose";
import Solicitud from "../Modelos/solicitudModelos.js";
import Usuario from "../Modelos/usuariosModelos.js";
import Cantante from "../Modelos/cantanteModelos.js";

import { notificar, notificarAdmins } from "../servicios/notificaciones.js";
const texto = (v, max) => String(v ?? "").trim().slice(0, max);
const urlValida = (u) => { try { return ["http:", "https:"].includes(new URL(u).protocol); } catch { return false; } };
const limpiarExtras = (b = {}) => ({
  nombreArtistico: texto(b.nombreArtistico, 80),
  genero: texto(b.genero, 60),
  enlaces: (Array.isArray(b.enlaces) ? b.enlaces : []).map((e) => texto(e, 300)).filter(urlValida).slice(0, 5),
  muestraUrl: urlValida(b.muestraUrl) ? texto(b.muestraUrl, 400) : "",
});
const avisarAdmins = (solicitud, usuario) => notificarAdmins({
  tipo: "solicitud_artista", actor: solicitud.nombreArtistico || usuario.nombre, texto: "pidió ser artista en Auralis",
  detalle: solicitud.genero ? `Género: ${solicitud.genero}` : "", imagen: usuario.avatar || "",
  datos: { solicitudId: String(solicitud._id), usuarioId: String(usuario._id) },
});
// Usuario: enviar solicitud para ser artista
export const crearSolicitud = async (req, res) => {
  try {
    const { id } = req.params;
    const { mensaje } = req.body;

    if (!mongoose.Types.ObjectId.isValid(id))
      return res.status(400).json({ message: "ID no válido" });

    const usuario = await Usuario.findById(id);
    if (!usuario) return res.status(404).json({ message: "Usuario no encontrado" });

    if (usuario.rol === "cantante" || usuario.rol === "administrador")
      return res.status(400).json({ message: "Ya eres artista" });

    // Si ya tiene solicitud pendiente o aceptada, no duplicar
    const existente = await Solicitud.findOne({ userId: id });
    if (existente) {
      if (existente.estado === "pendiente")
        return res.status(400).json({ message: "Ya tienes una solicitud pendiente" });
      if (existente.estado === "aceptada")
        return res.status(400).json({ message: "Tu solicitud ya fue aceptada" });
      // Si fue rechazada, permitir reenviar
      existente.estado = "pendiente";
      existente.mensaje = mensaje || "";
      Object.assign(existente, limpiarExtras(req.body), { motivoRechazo: "" });
      await existente.save();
      await avisarAdmins(existente, usuario);
      return res.status(200).json({ message: "Solicitud reenviada", solicitud: existente });
    }

    const solicitud = new Solicitud({
      userId: id,
      nombre: usuario.nombre,
      email: usuario.email,
      mensaje: mensaje || "",
      ...limpiarExtras(req.body),
    });
    await solicitud.save();
    await avisarAdmins(solicitud, usuario);
    res.status(201).json({ message: "Solicitud enviada correctamente", solicitud });
  } catch (error) {
    console.error("Error al crear solicitud:", error);
    res.status(500).json({ message: "Error al enviar la solicitud" });
  }
};

// Usuario: obtener su propia solicitud
export const obtenerMiSolicitud = async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id))
      return res.status(400).json({ message: "ID no válido" });
    const solicitud = await Solicitud.findOne({ userId: id });
    res.json(solicitud || null);
  } catch (error) {
    res.status(500).json({ message: "Error al obtener la solicitud" });
  }
};

// Admin: listar todas las solicitudes
export const listarSolicitudes = async (req, res) => {
  try {
    const { estado } = req.query;
    const filtro = estado ? { estado } : {};
    const solicitudes = await Solicitud.find(filtro)
      .populate("userId", "nombre email avatar rol")
      .sort({ createdAt: -1 });
    res.json(solicitudes);
  } catch (error) {
    res.status(500).json({ message: "Error al listar solicitudes" });
  }
};

// Admin: aceptar solicitud → cambia rol y crea perfil de cantante
export const aceptarSolicitud = async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id))
      return res.status(400).json({ message: "ID no válido" });

    const solicitud = await Solicitud.findById(id).populate("userId");
    if (!solicitud) return res.status(404).json({ message: "Solicitud no encontrada" });

    if (solicitud.estado !== "pendiente") return res.status(409).json({ message: `La solicitud ya está ${solicitud.estado}`, estado: solicitud.estado });
    const usuario = solicitud.userId;
    usuario.rol = "cantante";
    await usuario.save();

    let cantante = await Cantante.findOne({ cantante: usuario.nombre });
    if (!cantante) {
      cantante = new Cantante({ cantante: usuario.nombre, canciones: [], avatar: usuario.avatar || null, usuario: usuario._id });
      await cantante.save();
    } else if (!cantante.usuario) {
      cantante.usuario = usuario._id;
      await cantante.save();
    }

    solicitud.estado = "aceptada";
    solicitud.motivoRechazo = "";
    await solicitud.save();

    await notificar(usuario._id, {
      tipo: "solicitud_resuelta", actor: "Auralis", texto: "aprobó tu solicitud: ya eres artista",
      detalle: "Ya puedes subir tus canciones.", datos: { aprobada: true },
    });
    res.json({ message: "Solicitud aceptada. El usuario ahora es artista.", cantante });
  } catch (error) {
    console.error("Error al aceptar solicitud:", error);
    res.status(500).json({ message: "Error al aceptar la solicitud" });
  }
};

// Admin: rechazar solicitud
export const rechazarSolicitud = async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id))
      return res.status(400).json({ message: "ID no válido" });

    const solicitud = await Solicitud.findById(id);
    if (!solicitud) return res.status(404).json({ message: "Solicitud no encontrada" });

    if (solicitud.estado !== "pendiente") return res.status(409).json({ message: `La solicitud ya está ${solicitud.estado}`, estado: solicitud.estado });
    solicitud.estado = "rechazada";
    solicitud.motivoRechazo = texto(req.body?.motivo, 300);
    await solicitud.save();

    await notificar(solicitud.userId, {
      tipo: "solicitud_resuelta", actor: "Auralis", texto: "no pudo aprobar tu solicitud de artista",
      detalle: solicitud.motivoRechazo || "Puedes volver a enviarla cuando quieras.", datos: { aprobada: false },
    });
    res.json({ message: "Solicitud rechazada" });
  } catch (error) {
    res.status(500).json({ message: "Error al rechazar la solicitud" });
  }
};
