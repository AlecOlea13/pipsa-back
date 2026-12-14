/** models/HorarioAsistencia.js  →  src/models/HorarioAsistencia.js */
import mongoose from "mongoose";

const diaSchema = new mongoose.Schema({
  dia:       { type: Number, min: 0, max: 6, required: true },   // 0=domingo … 6=sábado
  laborable: { type: Boolean, default: false },
  entrada:   { type: String, default: "" },                      // "08:30"
  salida:    { type: String, default: "" },                      // "17:30"
}, { _id: false });

const horarioSchema = new mongoose.Schema({
  nombre:       { type: String, required: true, trim: true },
  vigenteDesde: { type: String, required: true },                // "AAAA-MM-DD"
  vigenteHasta: { type: String, default: "" },                   // vacío = sin fecha de fin
  usuarios:     [{ type: mongoose.Schema.Types.ObjectId, ref: "User" }], // vacío = aplica a todos
  dias:         { type: [diaSchema], default: [] },
  notas:        { type: String, default: "" },
  activo:       { type: Boolean, default: true },
  creadoPor:    { type: mongoose.Schema.Types.ObjectId, ref: "User" },
}, { timestamps: true });

// Idempotente: si el archivo se evalúa dos veces (recargas / reintentos en Vercel) no vuelve a registrar el modelo.
export default mongoose.models.HorarioAsistencia || mongoose.model("HorarioAsistencia", horarioSchema);