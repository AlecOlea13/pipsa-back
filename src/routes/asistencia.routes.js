/** routes/asistencia.routes.js  →  src/routes/asistencia.routes.js
 *  En app.js:  import asistenciaRoutes from "./routes/asistencia.routes.js";
 *              app.use("/api/asistencia", asistenciaRoutes);   (junto a las demás rutas) */
import { Router } from "express";
import { auth, requireRol } from "../middleware/auth.js";
import {
  previewImportacion, crearLote, guardarFilas, cerrarLote, getLotes, getEmpleados, getChecadas, getResumen,
} from "../controllers/asistencia.controller.js";
import {
  getHorarios, crearHorario, actualizarHorario, eliminarHorario,
  getDescansos, crearRotacion, eliminarDescanso,
} from "../controllers/horario.controller.js";

const router = Router();
const admin = [auth, requireRol("developer", "gerencia")];

router.post("/importar/preview",         ...admin, previewImportacion);
router.post("/importar/lote",            ...admin, crearLote);
router.post("/importar/lote/:id/filas",  ...admin, guardarFilas);
router.post("/importar/lote/:id/cerrar", ...admin, cerrarLote);
router.get("/lotes",                     ...admin, getLotes);
router.get("/empleados",                 ...admin, getEmpleados);
router.get("/checadas",                  ...admin, getChecadas);
router.get("/resumen",                   ...admin, getResumen);

router.get("/horarios",                  ...admin, getHorarios);
router.post("/horarios",                 ...admin, crearHorario);
router.put("/horarios/:id",              ...admin, actualizarHorario);
router.delete("/horarios/:id",           ...admin, eliminarHorario);
router.get("/descansos",                 ...admin, getDescansos);
router.post("/descansos/rotacion",       ...admin, crearRotacion);
router.delete("/descansos/:id",          ...admin, eliminarDescanso);

export default router;