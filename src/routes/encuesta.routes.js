// src/routes/encuesta.routes.js
import { Router } from "express";
import { auth, requireRol } from "../middleware/auth.js";
import {
  enviarEncuesta, crearEncuestaGeneral, enviarCorreoGeneral, guardarAcciones,
  getEncuestaPublica, responderEncuesta, getEncuestas, getEncuesta, getResumenEncuestas, accesoLectura,
} from "../controllers/encuesta.controller.js";

const router = Router();

// ── Rutas PÚBLICAS (sin token) ────────────────────────────────────────────────
router.get("/responder/:token",  getEncuestaPublica);
router.post("/responder/:token", responderEncuesta);

// ── Lectura: administración, o quien tenga el permiso "auditoria" (solo lectura) ──
router.get("/resumen", auth, accesoLectura, getResumenEncuestas);
router.get("/",        auth, accesoLectura, getEncuestas);

// ── Rutas PRIVADAS (administración) ───────────────────────────────────────────
const rolesAdmin = ["developer", "gerencia", "oficina"];
router.post("/general",             auth, requireRol(...rolesAdmin), crearEncuestaGeneral);
router.post("/enviar/:servicioId",  auth, requireRol(...rolesAdmin), enviarEncuesta);
router.post("/:id/enviar-correo",   auth, requireRol(...rolesAdmin), enviarCorreoGeneral);
router.put("/:id/acciones",         auth, requireRol(...rolesAdmin), guardarAcciones);
router.get("/:id",                  auth, accesoLectura, getEncuesta);

export default router;