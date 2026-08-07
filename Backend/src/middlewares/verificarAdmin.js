import Usuario from "../Modelos/usuariosModelos.js";

/**
 * Comprueba el rol contra la base de datos y no solo contra el token: si a alguien le quitan
 * el rol de administrador o lo suspenden, pierde el acceso aunque su token siga vigente.
 */
export const soloAdmin = async (req, res, next) => {
  try {
    if (!req.usuario?.id) return res.status(401).json({ message: "No hay usuario en la petición" });
    const u = await Usuario.findById(req.usuario.id).select("rol suspendido");
    if (!u || u.rol !== "administrador" || u.suspendido) {
      return res.status(403).json({ message: "Acceso denegado" });
    }
    next();
  } catch (e) {
    res.status(500).json({ message: "Error al verificar permisos" });
  }
};

export default soloAdmin;
