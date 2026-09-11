import Usuario from "../Modelos/usuariosModelos.js";
import jwt from "jsonwebtoken";
import bcrypt from "bcrypt";
import mongoose from "mongoose";
import Cantante from "../Modelos/cantanteModelos.js";

import { notificar } from "../servicios/notificaciones.js";
import { registrarReproduccion } from "../servicios/reproducciones.js";
import { marcarSuspendido, quitarSuspension } from "../servicios/suspendidos.js";
 const Registro = async (req, res) => {
  try {
    const { nombre, email, password } = req.body;

    if (!nombre || !email || !password) {
      return res.status(400).json({ message: "Todos los campos son obligatorios." });
    }

    const usuarioExistente = await Usuario.findOne({ email });
    if (usuarioExistente) {
      return res.status(400).json({ message: "El correo ya está registrado." });
    }

    const hashedPassword = await bcrypt.hash(password, 10);
    const NuevoUsuario = new Usuario({ nombre, email, password: hashedPassword, rol: "usuario" });
    await NuevoUsuario.save();

    await notificar(NuevoUsuario._id, {
      tipo: "sistema", actor: "Auralis", texto: "te da la bienvenida",
      detalle: "Estás en el plan Free. Explora música completa de Audius y crea tus playlists.",
    });
    res.status(201).json({ message: "Usuario Registrado", usuario: { id: NuevoUsuario._id, nombre, email, rol: NuevoUsuario.rol } });
  } catch (error) {
    console.error("❌ Error al registrar usuario:", error);
    res.status(500).json({ message: "Error interno del servidor." });
  }
};

 const login = async (req, res) => {
  try {

    const { email, password } = req.body;
    if (!email || !password) return res.status(400).json({ message: "Email y contraseña son requeridos." });

    const usuario = await Usuario.findOne({ email });
    if (!usuario) return res.status(401).json({ message: "Credenciales incorrectas." });

    const isMatch = await bcrypt.compare(password, usuario.password);
    if (!isMatch) return res.status(401).json({ message: "Credenciales incorrectas." });

    if (usuario.suspendido) {
      return res.status(403).json({ message: "Tu cuenta está suspendida. Contacta con soporte.", suspendida: true });
    }
    const token = jwt.sign({ id: usuario._id, rol: usuario.rol }, process.env.JWT_SECRET, { expiresIn: "1h" });
    res.status(200).json({
      message: "Inicio de sesión exitoso.",
      token,
      user: {
        _id: usuario._id,
        nombre: usuario.nombre,
        email: usuario.email,
        rol: usuario.rol
      }
    });
      } catch (error) {
    console.error("❌ Error en login:", error);
    res.status(500).json({ message: "Error interno del servidor." });
  }
};

 const obtenerUsuarios = async (req, res) => {
  try {
    const usuarios = await Usuario.find();
    res.status(200).json(usuarios);
  } catch (error) {
    res.status(500).json({ message: "Error al obtener los usuarios" });
  }
};

 const obtenerUsuario = async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) return res.status(400).json({ message: "ID no válido" });
    const usuario = await Usuario.findById(id).populate("playlists");
    if (!usuario) return res.status(404).json({ message: "Usuario no encontrado" });
    res.status(200).json(usuario);
  } catch (error) {
    console.error("Error en obtener usuario", error);
    res.status(500).json({ message: "Error interno del servidor" });
  }
};

const actualizarUsuario = async (req, res) => {
  try {
    const { id } = req.params;
    const { nombre, email, password } = req.body;
    if (!mongoose.Types.ObjectId.isValid(id)) return res.status(400).json({ message: "ID no válido" });
    let updateData = { nombre, email };
    if (password) updateData.password = await bcrypt.hash(password, 10);
    const usuario = await Usuario.findByIdAndUpdate(id, updateData, { new: true });
    if (!usuario) return res.status(404).json({ message: "Usuario no encontrado" });
    res.status(200).json(usuario);
  } catch (error) {
    res.status(500).json({ message: "Error interno del servidor" });
  }
};

 const eliminarUsuario = async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) return res.status(400).json({ message: "ID no válido" });
    const usuario = await Usuario.findByIdAndDelete(id);
    if (!usuario) return res.status(404).json({ message: "Usuario no encontrado" });
    res.status(200).json({ message: "Usuario eliminado" });
  } catch (error) {
    res.status(500).json({ message: "Error interno del servidor" });
  }
};

 const updateUserRole = async (req, res) => {
  try {
    const { id } = req.params;
    const { role } = req.body;
    if (!mongoose.Types.ObjectId.isValid(id)) return res.status(400).json({ error: "ID no válido" });
    const user = await Usuario.findById(id);
    if (!user) return res.status(404).json({ error: "Usuario no encontrado" });
    const rolAnterior = user.rol;
    user.rol = role;
    await user.save();
    if (rolAnterior !== role) {
      await notificar(user._id, {
        tipo: "sistema", actor: "Auralis", texto: `cambió tu rol a ${role === "cantante" ? "Artista" : role === "administrador" ? "Administrador" : "Oyente"}`,
      });
    }
    if (role === "cantante") {
      let cantanteExistente = await Cantante.findOne({ cantante: user.nombre });
      if (!cantanteExistente) {
        const nuevoCantante = new Cantante({ cantante: user.nombre, canciones: [], avatar: user.avatar || null, usuario: user._id });
        await nuevoCantante.save();
      }
    }
    res.json({ message: "Rol actualizado con éxito", user });
  } catch (error) {
    console.error("Error al actualizar el rol:", error);
    res.status(500).json({ error: "Error al actualizar el rol" });
  }
};

const obtenerStats = async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) return res.status(400).json({ message: "ID no válido" });

    const usuario = await Usuario.findById(id);
    if (!usuario) return res.status(404).json({ message: "Usuario no encontrado" });

    const historial = usuario.historial || [];
    const total = historial.length;

    const genreCount = {};
    historial.forEach(h => { if (h.genero) genreCount[h.genero] = (genreCount[h.genero] || 0) + 1; });
    const favGenero = Object.entries(genreCount).sort(([,a],[,b]) => b-a)[0]?.[0] || null;

    const artistCount = {};
    historial.forEach(h => { if (h.cantante) artistCount[h.cantante] = (artistCount[h.cantante] || 0) + 1; });
    const favArtista = Object.entries(artistCount).sort(([,a],[,b]) => b-a)[0]?.[0] || null;
    const artTopCount = Object.values(artistCount).sort((a,b) => b-a)[0] || 0;

    const tiempoMinutos = Math.round(total * 3.5);
    const artistasUnicos = new Set(historial.map(h => h.cantante).filter(Boolean)).size;
    const numPlaylists = (usuario.playlists || []).length;

    const recientes = [...historial].reverse().slice(0, 10).map(h => ({
      titulo: h.titulo, cantante: h.cantante, fecha: h.fecha
    }));

    const genreChart = Object.entries(genreCount)
      .sort(([,a],[,b]) => b-a)
      .slice(0, 5)
      .map(([nombre, count]) => ({ nombre, count }));

    res.status(200).json({
      total, favGenero, favArtista, artTopCount,
      tiempoMinutos, artistasUnicos, numPlaylists,
      recientes, genreChart
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Error al obtener estadísticas" });
  }
};

const registrarPlay = async (req, res) => {
  try {
    const { id } = req.params;
    const { cancionId, titulo, cantante, genero, imagen, fuente } = req.body;
    if (!mongoose.Types.ObjectId.isValid(id)) return res.status(400).json({ message: "ID no válido" });

    await Usuario.findByIdAndUpdate(id, {
      $push: { historial: { $each: [{ cancion: cancionId, titulo, cantante, genero, fecha: new Date() }], $slice: -500 } }
    });

    // Las estadísticas se registran en segundo plano: no hacen esperar al reproductor.
    registrarReproduccion(req.usuario?.id || id, { cancionId, titulo, cantante, genero, imagen, fuente });
    res.status(200).json({ message: "Reproducción registrada" });
  } catch (error) {
    res.status(500).json({ message: "Error al registrar reproducción" });
  }
};

const actualizarConfig = async (req, res) => {
  try {
    const { id } = req.params;
    const { config } = req.body;
    if (!mongoose.Types.ObjectId.isValid(id)) return res.status(400).json({ message: "ID no válido" });

    const usuario = await Usuario.findByIdAndUpdate(id, { $set: { config } }, { new: true });
    if (!usuario) return res.status(404).json({ message: "Usuario no encontrado" });
    res.status(200).json(usuario);
  } catch (error) {
    res.status(500).json({ message: "Error al actualizar configuración" });
  }
};

const cambiarPassword = async (req, res) => {
  try {
    const { id } = req.params;
    const { passwordActual, passwordNueva } = req.body;
    if (!mongoose.Types.ObjectId.isValid(id)) return res.status(400).json({ message: "ID no válido" });

    const usuario = await Usuario.findById(id);
    if (!usuario) return res.status(404).json({ message: "Usuario no encontrado" });

    const match = await bcrypt.compare(passwordActual, usuario.password);
    if (!match) return res.status(401).json({ message: "La contraseña actual es incorrecta" });

    usuario.password = await bcrypt.hash(passwordNueva, 10);
    await usuario.save();
    res.status(200).json({ message: "Contraseña actualizada con éxito" });
  } catch (error) {
    res.status(500).json({ message: "Error al cambiar la contraseña" });
  }
};

const solicitarArtista = async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) return res.status(400).json({ message: "ID no válido" });

    const usuario = await Usuario.findById(id);
    if (!usuario) return res.status(404).json({ message: "Usuario no encontrado" });

    if (usuario.rol === "cantante" || usuario.rol === "administrador") {
      return res.status(400).json({ message: "El usuario ya es artista" });
    }

    usuario.rol = "cantante";
    await usuario.save();

    let cantanteExistente = await Cantante.findOne({ cantante: usuario.nombre });
    if (!cantanteExistente) {
      const nuevoCantante = new Cantante({ cantante: usuario.nombre, canciones: [], avatar: usuario.avatar || null });
      await nuevoCantante.save();
    }

    res.json({ message: "Ahora eres artista en Auralis", user: usuario });
  } catch (error) {
    console.error("Error al solicitar artista:", error);
    res.status(500).json({ message: "Error al procesar la solicitud" });
  }
};

export default { Registro, login, obtenerUsuarios, obtenerUsuario, actualizarUsuario, eliminarUsuario, updateUserRole, solicitarArtista, obtenerStats, registrarPlay, actualizarConfig, cambiarPassword };
