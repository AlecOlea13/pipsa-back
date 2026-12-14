/**
 * models/ChecadaAsistencia.js  →  src/models/ChecadaAsistencia.js
 *
 * Checada ORIGINAL importada del checador (iVMS-4200). Es un registro de solo-inserción:
 * no se edita ni se borra. Cualquier corrección va en otra colección (etapa 3).
 * La relación con el empleado NO se guarda aquí: se resuelve al consultar con User.idChecador,
 * así, asignar o corregir un ID después aplica a todo el historial sin tocar los originales.
 */
import mongoose from "mongoose";

const checadaSchema = new mongoose.Schema(
  {
    idPersona:   { type: String, required: true, index: true },   // TEXTO; conserva ceros ("00000015")
    nombreEnArchivo: { type: String, default: "" },
    departamento:    { type: String, default: "" },

    // Hora del checador, tal cual (hora local de México, sin zona en el archivo)
    fechaLocal:  { type: String, required: true, index: true },    // "2026-12-08"
    horaLocal:   { type: String, required: true },                 // "08:26:56"
    fechaHora:   { type: Date,   required: true },                 // misma hora, como instante (UTC-6)

    estadoOriginal:    { type: String, default: "" },              // "Registro de entrada" / "Registro de salida"
    tipo:              { type: String, enum: ["entrada", "salida", "otro"], default: "otro" },
    puntoVerificacion: { type: String, default: "" },
    fuenteDatos:       { type: String, default: "" },              // columna "Fuente de datos" del archivo
    fuente:            { type: String, default: "ivms-csv" },      // de dónde entró al sistema

    lote:    { type: mongoose.Schema.Types.ObjectId, ref: "ImportacionAsistencia", required: true },
    huella:  { type: String, required: true, unique: true },       // evita duplicados al reimportar
    crudo:   { type: mongoose.Schema.Types.Mixed, default: null }, // fila original completa
  },
  { timestamps: true }
);

checadaSchema.index({ idPersona: 1, fechaLocal: 1 });

// Los originales no se modifican ni se eliminan desde la aplicación.
const BLOQUEADAS = ["updateOne", "updateMany", "findOneAndUpdate", "findOneAndReplace", "replaceOne",
                    "deleteOne", "deleteMany", "findOneAndDelete"];
for (const op of BLOQUEADAS) {
  checadaSchema.pre(op, function () {
    throw new Error("Las checadas originales no se pueden modificar ni eliminar.");
  });
}

// Idempotente: si el archivo se evalúa dos veces (recargas / reintentos en Vercel) no vuelve a registrar el modelo.
export default mongoose.models.ChecadaAsistencia || mongoose.model("ChecadaAsistencia", checadaSchema);