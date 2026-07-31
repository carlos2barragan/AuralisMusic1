import mongoose from "mongoose";

const reporteSchema = new mongoose.Schema(
  {
    tipo: { type: String, enum: ["cancion", "perfil", "playlist"], required: true },
    objetivoId: { type: String, required: true },
    objetivoNombre: { type: String, default: "" },
    motivo: { type: String, required: true, maxlength: 120 },
    detalle: { type: String, default: "", maxlength: 600 },
    reportadoPor: { type: mongoose.Schema.Types.ObjectId, ref: "Usuario", required: true },
    estado: { type: String, enum: ["pendiente", "descartado", "resuelto"], default: "pendiente" },
    accion: { type: String, default: "" },
    resueltoPor: { type: mongoose.Schema.Types.ObjectId, ref: "Usuario" },
  },
  { timestamps: true }
);

export default mongoose.model("Reporte", reporteSchema);
