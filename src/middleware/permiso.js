// src/middleware/permiso.js
// Deja pasar a developer/gerencia siempre; a cualquier otro rol solo si su usuario
// tiene el permiso indicado (se lee de la BD, no del token, para que revocarlo surta efecto de inmediato).
import User from "../models/User.js";

export function requirePermiso(permiso) {
  return async (req, res, next) => {
    try {
      if (["developer", "gerencia"].includes(req.userRol)) return next();
      const u = await User.findById(req.userId).select("permisos activo");
      if (u?.activo && (u.permisos ?? []).includes(permiso)) return next();
      return res.status(403).json({ message: "No tienes permiso para esto" });
    } catch {
      return res.status(500).json({ message: "Error en el servidor" });
    }
  };
}