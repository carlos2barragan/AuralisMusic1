import { Router } from "express";
import tokenValido from "../middlewares/autenticacion.js";
import { listar, marcarLeida, marcarTodasLeidas, eliminar } from "../Controladores/notificacionesController.js";

const router = Router();

router.get("/notificaciones", tokenValido, listar);
// "leer-todas" va antes que "/:id" para que no se interprete como un ID.
router.patch("/notificaciones/leer-todas", tokenValido, marcarTodasLeidas);
router.patch("/notificaciones/:id/leida", tokenValido, marcarLeida);
router.delete("/notificaciones/:id", tokenValido, eliminar);

export default router;
