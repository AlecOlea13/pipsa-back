// src/routes/reporteCliente.routes.js
import { Router } from "express";
import { auth, requireRol } from "../middleware/auth.js";
import {
  getReportes, crearReporte, actualizarEstatus, getMontacargasCliente,
  getResponsables, getResumenQuejas, getRevisiones, crearRevision, accesoLectura,
} from "../controllers/reporteCliente.controller.js";

const router = Router();
const admin = ["developer", "gerencia"];

router.get("/mis-montacargas", auth, requireRol("cliente"), getMontacargasCliente);
router.get("/responsables",    auth, requireRol(...admin), getResponsables);
router.get("/resumen",         auth, accesoLectura, getResumenQuejas);
router.get("/revisiones",      auth, accesoLectura, getRevisiones);
router.post("/revisiones",     auth, requireRol(...admin), crearRevision);
router.get("/",    auth, requireRol("developer", "gerencia", "cliente"), getReportes);
router.post("/",   auth, requireRol("cliente"), crearReporte);
router.put("/:id", auth, requireRol(...admin), actualizarEstatus);

export default router;