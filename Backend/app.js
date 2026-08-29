import "dotenv/config";
import express from "express";
import session from "express-session";
import { connectDB } from "./src/config/database.js";
import cors from "cors";
import path from "path";
import { fileURLToPath } from "url";
import { dirname } from "path";

import usuariosrutas from "./src/rutas/usuariosrutas.js";
import cancionesrutas from "./src/rutas/cancionesrutas.js";
import cantantesrutas from "./src/rutas/cantantesrutas.js";
import playlistrutas from "./src/rutas/playlistrutas.js";
import uploadRoutes from "./src/rutas/uploads.js";
import spotifyrutas from "./src/rutas/spotifyrutas.js";
import solicitudesrutas from "./src/rutas/solicitudesrutas.js";

import notificacionesrutas from "./src/rutas/notificacionesrutas.js";
import socialrutas from "./src/rutas/socialrutas.js";
import adminrutas from "./src/rutas/adminrutas.js";
import Usuario from "./src/Modelos/usuariosModelos.js";
import { cargarSuspendidos } from "./src/servicios/suspendidos.js";
import { tomarMuestra } from "./src/servicios/presencia.js";
const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

connectDB().then(async () => {
  // Los tokens de cuentas suspendidas se rechazan sin consultar la base en cada petición.
  cargarSuspendidos((await Usuario.find({ suspendido: true }).select("_id")).map((u) => u._id));
}).catch((err) => {
  console.error("Error en la conexión a la base de datos:", err);
  process.exit(1);
});

const allowedOrigins = [
  process.env.FRONTEND_URL_LOCAL,
  process.env.FRONTEND_URL_PROD,
].filter(Boolean);

const app = express();
app.use(cors({
  origin: (origin, callback) => {
    if (!origin || allowedOrigins.includes(origin)) return callback(null, true);
    callback(new Error("Origen no permitido por CORS"));
  },
  credentials: true,
}));

app.use(session({
  secret: process.env.SESSION_SECRET || "auralis_session_secret",
  resave: false,
  saveUninitialized: false,
  cookie: { secure: process.env.NODE_ENV === "production", httpOnly: true, maxAge: 3600000 },
}));

app.use(express.json());
app.use(express.urlencoded({ extended: true }));
// Express 5 deja req.body en undefined cuando la petición no trae cuerpo
app.use((req, res, next) => {
  req.body ??= {};
  next();
});

app.use("/public/uploads", express.static(path.join(__dirname, "public/uploads")));

app.use("/Api", usuariosrutas);
app.use("/Api", cantantesrutas);
app.use("/Api", cancionesrutas);
app.use("/Api", playlistrutas);
app.use("/Api", uploadRoutes);
app.use("/Api", spotifyrutas);
app.use("/Api", solicitudesrutas);

app.use("/Api", notificacionesrutas);
app.use("/Api", socialrutas);
app.use("/Api", adminrutas);
app.use((req, res, next) => {
  res.status(404).json({ error: "Ruta no encontrada" });
});

app.use((err, req, res, next) => {
  console.error("Error interno:", err);
  res.status(500).json({ error: "Error interno del servidor" });
});

setInterval(tomarMuestra, 30_000).unref();
const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`Servidor corriendo en: ${process.env.BACKEND_URL_LOCAL || `http://localhost:${PORT}`}`);
});
