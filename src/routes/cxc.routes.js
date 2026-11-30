import { Router } from "express";
import { getCxcs, createCxc, updateCxc, deleteCxc, cobrarCxc, cobrarPorRep, cobrarMultiple, cancelarCxc } from "../controllers/cxc.controller.js";
import { auth, requireRol } from "../middleware/auth.js";

const router = Router();
const canAccess = requireRol("developer", "gerencia", "oficina");
const canCancel = requireRol("developer", "gerencia", "oficina");   // quita "oficina" aquí si solo gerencia debe cancelar
const canDelete = requireRol("developer", "gerencia");

router.get("/",                 auth, canAccess, getCxcs);
router.post("/",                auth, canAccess, createCxc);
router.post("/cobrar-por-rep",  auth, canAccess, cobrarPorRep);
router.post("/cobrar-multiple", auth, canAccess, cobrarMultiple);
router.put("/:id",              auth, canAccess, updateCxc);
router.delete("/:id",           auth, canDelete, deleteCxc);
router.post("/:id/cobrar",      auth, canAccess, cobrarCxc);
router.post("/:id/cancelar",    auth, canCancel, cancelarCxc);

export default router;