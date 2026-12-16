// src/models/ReporteCliente.js
// Reportes de clientes + quejas y reclamaciones (mismo módulo). Los registros anteriores se consideran tipo "reporte".
import mongoose from "mongoose";

const historialSchema = new mongoose.Schema({
  fecha:   { type: Date, default: Date.now },
  usuario: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
  evento:  { type: String, required: true },     // ej. "Estatus: abierto → en proceso"
  nota:    { type: String, default: "" },
}, { _id: false });

const reporteClienteSchema = new mongoose.Schema({
  folio:      { type: String, required: true, unique: true },
  tipo:       { type: String, enum: ["reporte", "queja", "reclamacion"], default: "reporte" },
  cliente:    { type: mongoose.Schema.Types.ObjectId, ref: "Cliente", required: true },
  creadoPor:  { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  montacargas:{ type: mongoose.Schema.Types.ObjectId, ref: "Montacargas" },
  descripcion:{ type: String, required: true, trim: true },
  foto:       { type: String, default: null },
  estatus:    { type: String, enum: ["abierto", "en_proceso", "cerrado"], default: "abierto" },
  notaInterna:{ type: String, default: "" },

  // Atención (obligatorios para cerrar una queja o reclamación)
  responsable:      { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
  accionTomada:     { type: String, default: "", maxlength: 1000 },
  respuestaCliente: { type: String, default: "", maxlength: 1000 },
  fechaAtencion:    { type: Date, default: null },   // primera vez que salió de "abierto"
  fechaCierre:      { type: Date, default: null },
  cerradoPor:       { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
  historial:        { type: [historialSchema], default: [] },
}, { timestamps: true });

export default mongoose.models.ReporteCliente || mongoose.model("ReporteCliente", reporteClienteSchema);