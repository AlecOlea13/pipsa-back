import crypto from "crypto";
import Encuesta from "../models/Encuesta.js";
import Servicio from "../models/Servicio.js";
import Cliente from "../models/Cliente.js";
import User from "../models/User.js";
import { enviarEmailEncuesta, enviarEmailNotificacionEncuesta } from "../utils/mailer.js";

const NOTIFICACION_DESTINO = [
  { nombre: "Alec",        email: "tu_correo@gmail.com" },
  { nombre: "Administración", email: "admin@pipsamontacargas.com" },
];

function generarToken() {
  return crypto.randomBytes(32).toString("hex");
}

const BASE_URL = () => process.env.FRONTEND_URL || "https://last-to-do-u9vd.vercel.app";
const ROLES_ADMIN = ["developer", "gerencia", "oficina"];
const RE_EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Lectura de encuestas: administración, o un usuario con el permiso "auditoria" (p. ej. Dicka) en SOLO LECTURA.
 *  En solo lectura no se devuelven tokens (no pueden contestar por nadie) ni correos/teléfonos de clientes. */
export async function accesoLectura(req, res, next) {
  try {
    if (ROLES_ADMIN.includes(req.userRol)) { req.soloLectura = false; return next(); }
    const u = await User.findById(req.userId).select("permisos activo").lean();
    if (u && u.activo !== false && (u.permisos ?? []).includes("auditoria")) { req.soloLectura = true; return next(); }
    return res.status(403).json({ message: "No tienes permiso para ver las encuestas" });
  } catch (e) {
    return res.status(500).json({ message: "Error en el servidor" });
  }
}

export async function enviarEncuesta(req, res) {
  try {
    const { servicioId } = req.params;
    const { emailDestino } = req.body;

    const servicio = await Servicio.findById(servicioId)
      .populate("cliente", "nombre email")
      .populate("tecnicoAsignado", "nombre")
      .populate("montacargas", "numeroEconomico marca modelo");

    if (!servicio) return res.status(404).json({ message: "Servicio no encontrado" });
    if (servicio.estatus !== "cerrado") return res.status(400).json({ message: "Solo se puede enviar encuesta de servicios cerrados" });

    const encuestaExistente = await Encuesta.findOne({ servicio: servicioId, tipo: { $ne: "general" } });
if (encuestaExistente) {
  if (encuestaExistente.estatus === "respondida") {
    return res.status(400).json({
      message: "Esta encuesta ya fue respondida por el cliente.",
      estatus: "respondida",
    });
  }
  // Si existe pero no está respondida, la eliminamos y creamos una nueva
  await Encuesta.deleteOne({ _id: encuestaExistente._id });
}

    const email = emailDestino || servicio.cliente?.email;
    if (!email) return res.status(400).json({ message: "El cliente no tiene correo registrado. Proporciona un emailDestino en el body." });

    const token = generarToken();
    const encuesta = await Encuesta.create({
      servicio: servicioId,
      cliente: servicio.cliente._id,
      tecnicoAsignado: servicio.tecnicoAsignado?._id,
      token,
      emailEnviado: email,
      fechaEnvio: new Date(),
      estatus: "pendiente",
    });

    const linkEncuesta = `${BASE_URL()}/encuesta/${token}`;

    await enviarEmailEncuesta({ nombre: servicio.cliente.nombre, email }, servicio, linkEncuesta);

    res.status(201).json({
      message: "Encuesta enviada correctamente",
      encuestaId: encuesta._id,
      emailEnviado: email,
      link: linkEncuesta,
    });
  } catch (e) {
    console.error("Error al enviar encuesta:", e);
    res.status(500).json({ message: "Error en el servidor" });
  }
}

// ── POST /encuestas/general { clienteId, periodo?, nota?, emailDestino?, enviar? } ──
// Crea una encuesta general para un cliente y devuelve su link. Con enviar=true también la manda por correo.
export async function crearEncuestaGeneral(req, res) {
  try {
    const { clienteId, nota } = req.body ?? {};
    const periodo = String(req.body?.periodo ?? "").trim().slice(0, 60);
    const emailDestino = String(req.body?.emailDestino ?? "").trim();
    const enviar = req.body?.enviar === true;
    if (!clienteId) return res.status(400).json({ message: "Elige al cliente." });
    if (emailDestino && !RE_EMAIL.test(emailDestino)) return res.status(400).json({ message: "El correo no es válido." });

    const cliente = await Cliente.findById(clienteId).select("nombre email");
    if (!cliente) return res.status(404).json({ message: "Cliente no encontrado." });

    // Misma encuesta general, mismo cliente y periodo: respondida → no se repite; pendiente → se reutiliza su link
    const previa = await Encuesta.findOne({ tipo: "general", cliente: cliente._id, periodo: periodo || null });
    if (previa?.estatus === "respondida") return res.status(409).json({ message: "Este cliente ya respondió la encuesta de este periodo.", estatus: "respondida" });

    const email = emailDestino || cliente.email || "";
    if (enviar && !email) return res.status(400).json({ message: "El cliente no tiene correo registrado. Escribe uno para enviarla." });

    let enc = previa && previa.estatus === "pendiente" ? previa : null;
    if (!enc) {
      enc = await Encuesta.create({
        tipo: "general", cliente: cliente._id, periodo: periodo || undefined, nota: nota ? String(nota).trim().slice(0, 300) : undefined,
        token: generarToken(), estatus: "pendiente", creadoPor: req.userId,
      });
    }
    const link = `${BASE_URL()}/encuesta/${enc.token}`;

    let correoEnviado = false, errorCorreo = "";
    if (enviar) {
      try {
        await enviarEmailEncuesta({ nombre: cliente.nombre, email },
          { folio: periodo || "Encuesta de satisfacción", problema: "Queremos conocer tu opinión sobre nuestro servicio en general" }, link);
        enc.emailEnviado = email; enc.fechaEnvio = new Date(); await enc.save();
        correoEnviado = true;
      } catch (mailErr) {
        console.error("Error enviando encuesta general:", mailErr.message);
        errorCorreo = "La encuesta se creó, pero el correo no se pudo enviar. Copia el link y mándalo tú.";
      }
    }
    res.status(201).json({ encuestaId: enc._id, link, correoEnviado, emailEnviado: correoEnviado ? email : null, reutilizada: !!previa, aviso: errorCorreo || undefined });
  } catch (e) {
    console.error("Error al crear encuesta general:", e);
    res.status(500).json({ message: "Error en el servidor" });
  }
}

// ── POST /encuestas/:id/enviar-correo { emailDestino? } ── (enviar o reenviar una general pendiente)
export async function enviarCorreoGeneral(req, res) {
  try {
    const enc = await Encuesta.findById(req.params.id).populate("cliente", "nombre email");
    if (!enc || enc.tipo !== "general") return res.status(404).json({ message: "Encuesta general no encontrada" });
    if (enc.estatus !== "pendiente") return res.status(400).json({ message: "Esta encuesta ya no está pendiente." });
    const email = String(req.body?.emailDestino ?? "").trim() || enc.cliente?.email || "";
    if (!RE_EMAIL.test(email)) return res.status(400).json({ message: "Indica un correo válido." });
    await enviarEmailEncuesta({ nombre: enc.cliente?.nombre, email },
      { folio: enc.periodo || "Encuesta de satisfacción", problema: "Queremos conocer tu opinión sobre nuestro servicio en general" }, `${BASE_URL()}/encuesta/${enc.token}`);
    enc.emailEnviado = email; enc.fechaEnvio = new Date(); await enc.save();
    res.json({ ok: true, emailEnviado: email });
  } catch (e) {
    console.error("Error al enviar correo de encuesta general:", e);
    res.status(500).json({ message: "No se pudo enviar el correo." });
  }
}

// ── PUT /encuestas/:id/acciones { accionesDerivadas } ── (qué se hizo a partir de los comentarios)
export async function guardarAcciones(req, res) {
  try {
    const texto = String(req.body?.accionesDerivadas ?? "").trim().slice(0, 1000);
    const enc = await Encuesta.findById(req.params.id);
    if (!enc) return res.status(404).json({ message: "Encuesta no encontrada" });
    if (enc.estatus !== "respondida") return res.status(400).json({ message: "Solo se registran acciones en encuestas respondidas." });
    enc.accionesDerivadas = texto; enc.accionesPor = req.userId; enc.accionesEn = new Date();
    await enc.save();
    res.json({ ok: true, accionesDerivadas: enc.accionesDerivadas, accionesEn: enc.accionesEn });
  } catch (e) {
    res.status(500).json({ message: "Error en el servidor" });
  }
}

export async function getEncuestaPublica(req, res) {
  try {
    const encuesta = await Encuesta.findOne({ token: req.params.token })
      .populate("servicio", "folio fechaReporte problema")
      .populate("cliente", "nombre")
      .populate("tecnicoAsignado", "nombre");

    if (!encuesta) return res.status(404).json({ message: "Encuesta no encontrada" });
    if (encuesta.estatus === "respondida") return res.status(400).json({ message: "Esta encuesta ya fue respondida. ¡Gracias por tu tiempo!" });
    if (encuesta.estatus === "expirada") return res.status(400).json({ message: "Este link ha expirado." });

    res.json({
      tipo: encuesta.tipo ?? "servicio",
      periodo: encuesta.periodo,
      folioServicio: encuesta.servicio?.folio,
      fechaServicio: encuesta.servicio?.fechaReporte,
      problema: encuesta.servicio?.problema,
      cliente: encuesta.cliente?.nombre,
      tecnico: encuesta.tecnicoAsignado?.nombre,
    });
  } catch (e) {
    console.error("Error al obtener encuesta pública:", e);
    res.status(500).json({ message: "Error en el servidor" });
  }
}

export async function responderEncuesta(req, res) {
  try {
    const encuesta = await Encuesta.findOne({ token: req.params.token })
      .populate("servicio", "folio fechaReporte")
      .populate("cliente", "nombre");

    if (!encuesta) return res.status(404).json({ message: "Encuesta no encontrada" });
    if (encuesta.estatus !== "pendiente") return res.status(400).json({ message: "Esta encuesta ya no está disponible para responder" });

    const { p1_atencion, p2_tiempoAcordado, p3_satisfaccion, p4_comunicacion, p5_general, comentarios, recomendaria } = req.body;

    const errores = [];
    if (!p1_atencion || p1_atencion < 1 || p1_atencion > 5) errores.push("p1_atencion debe ser 1-5");
    if (!["si", "no", "parcialmente"].includes(p2_tiempoAcordado)) errores.push("p2_tiempoAcordado inválido");
    if (!p3_satisfaccion || p3_satisfaccion < 1 || p3_satisfaccion > 5) errores.push("p3_satisfaccion debe ser 1-5");
    if (!["si", "no", "parcialmente"].includes(p4_comunicacion)) errores.push("p4_comunicacion inválido");
    if (!p5_general || p5_general < 1 || p5_general > 5) errores.push("p5_general debe ser 1-5");
    if (recomendaria === undefined || recomendaria === null) errores.push("recomendaria es obligatorio");
    if (errores.length > 0) return res.status(400).json({ message: "Datos inválidos", errores });

    encuesta.p1_atencion       = Number(p1_atencion);
    encuesta.p2_tiempoAcordado = p2_tiempoAcordado;
    encuesta.p3_satisfaccion   = Number(p3_satisfaccion);
    encuesta.p4_comunicacion   = p4_comunicacion;
    encuesta.p5_general        = Number(p5_general);
    encuesta.comentarios       = comentarios?.trim() || "";
    encuesta.recomendaria      = Boolean(recomendaria);
    encuesta.estatus           = "respondida";
    encuesta.fechaRespuesta    = new Date();

    await encuesta.save();

    try {
    for (const dest of NOTIFICACION_DESTINO) {
        await enviarEmailNotificacionEncuesta(dest, encuesta);
    }
    } catch (mailErr) {
    console.error("Error enviando notificación interna de encuesta:", mailErr.message);
}

    res.json({ message: "¡Gracias por tu respuesta! Tu opinión es muy importante para nosotros." });
  } catch (e) {
    console.error("Error al responder encuesta:", e);
    res.status(500).json({ message: "Error en el servidor" });
  }
}

export async function getEncuestas(req, res) {
  try {
    const { estatus, tipo } = req.query;
    const filtro = {};
    if (estatus) filtro.estatus = estatus;
    if (tipo === "general") filtro.tipo = "general";
    else if (tipo === "servicio") filtro.tipo = { $ne: "general" };     // las anteriores no tienen el campo

    const encuestas = await Encuesta.find(filtro)
      .select(req.soloLectura ? "-token -emailEnviado" : "")
      .populate("servicio", "folio fechaReporte problema")
      .populate("cliente", req.soloLectura ? "nombre" : "nombre email")
      .populate("tecnicoAsignado", "nombre")
      .sort({ createdAt: -1 });

    res.json(encuestas);
  } catch (e) {
    res.status(500).json({ message: "Error en el servidor" });
  }
}

export async function getEncuesta(req, res) {
  try {
    const encuesta = await Encuesta.findById(req.params.id)
      .select(req.soloLectura ? "-token -emailEnviado" : "")
      .populate("servicio", "folio fechaReporte problema notasCierre")
      .populate("cliente", req.soloLectura ? "nombre" : "nombre email telefono")
      .populate("tecnicoAsignado", "nombre");

    if (!encuesta) return res.status(404).json({ message: "Encuesta no encontrada" });
    res.json(encuesta);
  } catch (e) {
    res.status(500).json({ message: "Error en el servidor" });
  }
}

export async function getResumenEncuestas(req, res) {
  try {
    const total       = await Encuesta.countDocuments();
    const respondidas = await Encuesta.countDocuments({ estatus: "respondida" });
    const pendientes  = await Encuesta.countDocuments({ estatus: "pendiente" });

    const [promedios] = await Encuesta.aggregate([
      { $match: { estatus: "respondida" } },
      {
        $group: {
          _id: null,
          p1: { $avg: "$p1_atencion" },
          p3: { $avg: "$p3_satisfaccion" },
          p5: { $avg: "$p5_general" },
          recomendarian: { $sum: { $cond: ["$recomendaria", 1, 0] } },
          total: { $sum: 1 },
        },
      },
    ]);

    const tasaRespuesta    = total > 0 ? Math.round((respondidas / total) * 100) : 0;
    const tasaRecomendacion = promedios?.total > 0 ? Math.round((promedios.recomendarian / promedios.total) * 100) : 0;

    res.json({
      total,
      respondidas,
      pendientes,
      tasaRespuesta,
      promedios: promedios ? {
        atencion:     Math.round(promedios.p1 * 10) / 10,
        satisfaccion: Math.round(promedios.p3 * 10) / 10,
        general:      Math.round(promedios.p5 * 10) / 10,
      } : null,
      tasaRecomendacion,
    });
  } catch (e) {
    res.status(500).json({ message: "Error en el servidor" });
  }
}