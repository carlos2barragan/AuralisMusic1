import jwt from "jsonwebtoken";
import { estaSuspendido } from "../servicios/suspendidos.js";
export const tokenValido = (req, res, next) => {
  const token = req.header('Authorization')?.split(' ')[1];
  
  if (!token) return res.status(401).json({ message: 'No se proporcionó token, autorización denegada.' });

  try {
    const verificado = jwt.verify(token, process.env.JWT_SECRET);
    req.usuario = verificado;
    next();
  } catch (error) {
    res.status(401).json({ message: 'Token no válido.' });
  }
};

export default tokenValido