import { Router } from "express";
import tokenValido from "../middlewares/autenticacion.js";
import { misSeguidos, seguir, dejarDeSeguir, registrarLatido, crearReporte, perfilPublico } from "../Controladores/socialController.js";

const router = Router();

router.get("/seguir", tokenValido, misSeguidos);
router.post("/seguir/:cantanteId", tokenValido, seguir);
router.delete("/seguir/:cantanteId", tokenValido, dejarDeSeguir);
router.post("/presencia", tokenValido, registrarLatido);
router.post("/reportes", tokenValido, crearReporte);
router.get("/perfil/:id", tokenValido, perfilPublico);

export default router;
