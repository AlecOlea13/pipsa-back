/** models/DescansoAsistencia.js  →  src/models/DescansoAsistencia.js
 *  Día de descanso de un empleado (p. ej. rotación de sábados). */
import mongoose from "mongoose";

const descansoSchema = new mongoose.Schema({
  usuario:   { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  fecha:     { type: String, required: true },                   // "AAAA-MM-DD"
  motivo:    { type: String, default: "Rotación de sábados" },
  creadoPor: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
}, { timestamps: true });
descansoSchema.index({ usuario: 1, fecha: 1 }, { unique: true });

// Idempotente: si el archivo se evalúa dos veces (recargas / reintentos en Vercel) no vuelve a registrar el modelo.
export default mongoose.models.DescansoAsistencia || mongoose.model("DescansoAsistencia", descansoSchema);