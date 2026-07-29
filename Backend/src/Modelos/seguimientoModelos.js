import mongoose from "mongoose";

const seguimientoSchema = new mongoose.Schema(
  {
    seguidor: { type: mongoose.Schema.Types.ObjectId, ref: "Usuario", required: true },
    cantante: { type: mongoose.Schema.Types.ObjectId, ref: "Cantante", required: true },
  },
  { timestamps: true }
);
seguimientoSchema.index({ seguidor: 1, cantante: 1 }, { unique: true });

export default mongoose.model("Seguimiento", seguimientoSchema);
