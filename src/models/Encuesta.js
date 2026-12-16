// src/models/Encuesta.js
import mongoose from "mongoose";

const encuestaSchema = new mongoose.Schema(
  {
    // "servicio" = la de siempre (por servicio cerrado) · "general" = satisfacción general del cliente, cada cierto tiempo
    tipo: { type: String, enum: ["servicio", "general"], default: "servicio" },

    // Solo las encuestas por servicio llevan servicio
    servicio: { type: mongoose.Schema.Types.ObjectId, ref: "Servicio", required: function () { return this.tipo !== "general"; } },
    cliente:  { type: mongoose.Schema.Types.ObjectId, ref: "Cliente", required: true },
    tecnicoAsignado: { type: mongoose.Schema.Types.ObjectId, ref: "User" },

    // Solo generales
    periodo: { type: String, trim: true, maxlength: 60 },       // ej. "Anual 2026"
    nota:    { type: String, trim: true, maxlength: 300 },      // nota interna
    creadoPor: { type: mongoose.Schema.Types.ObjectId, ref: "User" },

    // Token único para el link público (sin login)
    token: { type: String, required: true, unique: true },

    estatus: { type: String, enum: ["pendiente", "respondida", "expirada"], default: "pendiente" },
    emailEnviado:   { type: String },
    fechaEnvio:     { type: Date },
    fechaRespuesta: { type: Date },

    // ─── Respuestas del cliente (las mismas preguntas, con redacción distinta según el tipo) ───
    p1_atencion:       { type: Number, min: 1, max: 5 },
    p2_tiempoAcordado: { type: String, enum: ["si", "no", "parcialmente"] },
    p3_satisfaccion:   { type: Number, min: 1, max: 5 },
    p4_comunicacion:   { type: String, enum: ["si", "no", "parcialmente"] },
    p5_general:        { type: Number, min: 1, max: 5 },
    comentarios:       { type: String, maxlength: 1000 },
    recomendaria:      { type: Boolean },

    // Seguimiento interno: qué se hizo a partir de los comentarios
    accionesDerivadas: { type: String, maxlength: 1000, default: "" },
    accionesPor: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
    accionesEn:  { type: Date },
  },
  { timestamps: true }
);

export default mongoose.models.Encuesta || mongoose.model("Encuesta", encuestaSchema);