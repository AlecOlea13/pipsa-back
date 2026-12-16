// src/models/RevisionQuejas.js — registro de la revisión mensual de casos abiertos y tiempos de cierre
import mongoose from "mongoose";

const revisionSchema = new mongoose.Schema({
  mes:          { type: String, required: true, unique: true },          // "AAAA-MM"
  revisadoPor:  { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  observaciones:{ type: String, default: "", maxlength: 1000 },
  // Fotografía de los indicadores al momento de la revisión
  abiertas:     { type: Number, default: 0 },
  enProceso:    { type: Number, default: 0 },
  cerradasEnMes:{ type: Number, default: 0 },
  nuevasEnMes:  { type: Number, default: 0 },
  abiertasMas15d:{ type: Number, default: 0 },
  promedioCierreDias: { type: Number, default: null },
}, { timestamps: true });

export default mongoose.models.RevisionQuejas || mongoose.model("RevisionQuejas", revisionSchema);