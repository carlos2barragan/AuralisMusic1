import mongoose from "mongoose";

export const TIPOS_NOTIFICACION = [
  "lanzamiento", "cancion_publicada", "logro", "seguidor", "playlist_add",
  "solicitud_artista", "solicitud_resuelta", "reporte", "sistema", "plan",
];

const notificacionSchema = new mongoose.Schema(
  {
    usuario: { type: mongoose.Schema.Types.ObjectId, ref: "Usuario", required: true, index: true },
    tipo: { type: String, enum: TIPOS_NOTIFICACION, required: true },
    actor: { type: String, default: "" },
    texto: { type: String, required: true },
    detalle: { type: String, default: "" },
    imagen: { type: String, default: "" },
    datos: { type: mongoose.Schema.Types.Mixed, default: {} },
    leida: { type: Boolean, default: false },
  },
  { timestamps: true }
);
notificacionSchema.index({ usuario: 1, createdAt: -1 });

export default mongoose.model("Notificacion", notificacionSchema);
