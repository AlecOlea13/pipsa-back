// models/User.js  →  pipsa-back/src/models/User.js
import mongoose from "mongoose";

const userSchema = new mongoose.Schema(
  {
    username:   { type: String, required: true, trim: true, unique: true, lowercase: true },
    password:   { type: String, required: true },
    nombre:     { type: String, required: true, trim: true },
    rol:        { type: String, enum: ["developer", "gerencia", "oficina", "tecnico", "almacen", "supervisor_almacen", "cliente"], required: true },
    activo:     { type: Boolean, default: true },
    permisos:   { type: [String], default: [] },
    clienteRef: { type: mongoose.Schema.Types.ObjectId, ref: "Cliente", default: null },
    // ID de persona del checador (iVMS-4200), como TEXTO para conservar ceros ("00000015"). Opcional; no aplica a clientes.
    idChecador: { type: String, trim: true },
  },
  { timestamps: true }
);

export default mongoose.models.User || mongoose.model("User", userSchema);