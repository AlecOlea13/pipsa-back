/** models/ImportacionAsistencia.js  →  src/models/ImportacionAsistencia.js
 *  Bitácora de cada importación de CSV (quién, cuándo, qué archivo y qué resultó). */
import mongoose from "mongoose";

const importacionSchema = new mongoose.Schema(
  {
    archivo:     { type: String, default: "" },
    sha256:      { type: String, default: "" },
    fuente:      { type: String, default: "ivms-csv" },
    totalFilas:  { type: Number, default: 0 },
    desde:       { type: String, default: "" },     // primer día del archivo
    hasta:       { type: String, default: "" },     // último día del archivo
    insertadas:  { type: Number, default: 0 },
    duplicadas:  { type: Number, default: 0 },
    invalidas:   { type: Number, default: 0 },
    estado:      { type: String, enum: ["en_proceso", "completo"], default: "en_proceso" },
    importadoPor:{ type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  },
  { timestamps: true }
);

// Idempotente: si el archivo se evalúa dos veces (recargas / reintentos en Vercel) no vuelve a registrar el modelo.
export default mongoose.models.ImportacionAsistencia || mongoose.model("ImportacionAsistencia", importacionSchema);