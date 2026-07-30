import mongoose from "mongoose";

// Una fila por reproducción: alimenta las estadísticas del panel de administración.
const reproduccionSchema = new mongoose.Schema({
  usuario: { type: mongoose.Schema.Types.ObjectId, ref: "Usuario", required: true },
  fuente: { type: String, enum: ["auralis", "audius"], default: "auralis" },
  clave: { type: String, required: true },
  titulo: { type: String, default: "" },
  cantante: { type: String, default: "" },
  genero: { type: String, default: "" },
  imagen: { type: String, default: "" },
  fecha: { type: Date, default: Date.now, index: true },
});

export default mongoose.model("Reproduccion", reproduccionSchema);
