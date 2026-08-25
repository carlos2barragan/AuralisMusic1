import { Router } from "express";
import tokenValido from "../middlewares/autenticacion.js";
import soloAdmin from "../middlewares/verificarAdmin.js";
import * as a from "../Controladores/adminController.js";

const router = Router();

// Todo lo que cuelga de /admin exige un token válido Y que el rol de administrador siga vigente en la base de datos.
router.use("/admin", tokenValido, soloAdmin);

router.get("/admin/resumen", a.resumen);
router.get("/admin/en-vivo", a.enVivo);
router.get("/admin/actividad", a.actividad);
router.get("/admin/top", a.top);
router.get("/admin/reciente", a.reciente);

router.get("/admin/usuarios", a.listarUsuarios);
router.patch("/admin/usuarios/:id/rol", a.cambiarRol);
router.patch("/admin/usuarios/:id/plan", a.cambiarPlan);
router.patch("/admin/usuarios/:id/suspender", a.suspender);
router.patch("/admin/usuarios/:id/reactivar", a.reactivar);

router.get("/admin/canciones", a.listarCanciones);
router.patch("/admin/canciones/:id", a.editarCancion);
router.delete("/admin/canciones/:id", a.eliminarCancion);

router.get("/admin/reportes", a.listarReportes);
router.patch("/admin/reportes/:id", a.resolverReporte);

router.get("/admin/generos", a.listarGeneros);
router.post("/admin/generos", a.crearGenero);
router.put("/admin/generos", a.renombrarGenero);
router.delete("/admin/generos", a.borrarGenero);

export default router;
