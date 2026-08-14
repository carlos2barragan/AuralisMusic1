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

