import mongoose from "mongoose";

const generoSchema = new mongoose.Schema({ nombre: { type: String, required: true, trim: true } }, { timestamps: true });
generoSchema.index({ nombre: 1 }, { unique: true, collation: { locale: "es", strength: 2 } });

export default mongoose.model("Genero", generoSchema);
