import mongoose from "mongoose";
import Notificacion from "../Modelos/notificacionModelos.js";
import { TIPOS_DE_CATEGORIA } from "../servicios/notificaciones.js";

const idValido = (id) => mongoose.Types.ObjectId.isValid(id);

export const listar = async (req, res) => {
  try {
    const filtro = { usuario: req.usuario.id };
    const { categoria } = req.query;
    if (categoria) filtro.tipo = { $in: TIPOS_DE_CATEGORIA(String(categoria)) };
    const limite = Math.min(Math.max(parseInt(req.query.limit, 10) || 100, 1), 200);
    const [items, noLeidas] = await Promise.all([
      Notificacion.find(filtro).sort({ createdAt: -1 }).limit(limite),
      Notificacion.countDocuments({ usuario: req.usuario.id, leida: false }),
    ]);
    res.json({ items, noLeidas });
  } catch (e) {
    res.status(500).json({ message: "Error al obtener las notificaciones" });
  }
};

export const marcarLeida = async (req, res) => {
  try {
    if (!idValido(req.params.id)) return res.status(400).json({ message: "ID no válido" });
    const n = await Notificacion.findOneAndUpdate(
      { _id: req.params.id, usuario: req.usuario.id }, { leida: true }, { new: true });
    if (!n) return res.status(404).json({ message: "Notificación no encontrada" });
    res.json(n);
  } catch (e) {
    res.status(500).json({ message: "Error al actualizar la notificación" });
  }
};

export const marcarTodasLeidas = async (req, res) => {
  try {
    const r = await Notificacion.updateMany({ usuario: req.usuario.id, leida: false }, { leida: true });
    res.json({ actualizadas: r.modifiedCount ?? 0 });
  } catch (e) {
    res.status(500).json({ message: "Error al actualizar las notificaciones" });
  }
};

export const eliminar = async (req, res) => {
  try {
    if (!idValido(req.params.id)) return res.status(400).json({ message: "ID no válido" });
    const n = await Notificacion.findOneAndDelete({ _id: req.params.id, usuario: req.usuario.id });
    if (!n) return res.status(404).json({ message: "Notificación no encontrada" });
    res.json({ message: "Notificación eliminada" });
  } catch (e) {
    res.status(500).json({ message: "Error al eliminar la notificación" });
  }
};
