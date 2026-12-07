// routes/hallazgo.routes.js
import { Router } from "express";
import { auth, requireRol } from "../middleware/auth.js";
import { requirePermiso } from "../middleware/permiso.js";
import { getHallazgos, subirDocumento, eliminarDocumento } from "../controllers/hallazgo.controller.js";

const router = Router();

// Ver: developer y gerencia siempre; un cliente solo si su usuario tiene el permiso "auditoria" (p. ej. Dicka)
const puedeVer    = ["developer", "gerencia", "cliente"];
const puedeEditar = ["developer", "gerencia"];

router.get("/",                        auth, requireRol(...puedeVer),    requirePermiso("auditoria"), getHallazgos);
router.post("/:id/documentos",         auth, requireRol(...puedeEditar), subirDocumento);
router.delete("/:id/documentos/:docId",auth, requireRol(...puedeEditar), eliminarDocumento);

export default router;