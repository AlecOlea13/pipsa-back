// src/controllers/reporteCliente.controller.js
// Reportes, quejas y reclamaciones de clientes, con seguimiento, bitácora y revisión mensual.
import ReporteCliente from "../models/ReporteCliente.js";
import RevisionQuejas from "../models/RevisionQuejas.js";
import Montacargas from "../models/Montacargas.js";
import User from "../models/User.js";
import { enviarEmailReporteCliente } from "../utils/mailer.js";

const TIPOS = ["reporte", "queja", "reclamacion"];
const ESTATUS = ["abierto", "en_proceso", "cerrado"];
const esFormal = (t) => t === "queja" || t === "reclamacion";
const DIA = 86400000;
const redondear = (n) => Math.round(n * 10) / 10;
const mesMexico = (ms = Date.now()) => new Date(ms - 6 * 3600e3).toISOString().slice(0, 7);

async function generarFolio() {
  const ultimo = await ReporteCliente.findOne().sort({ createdAt: -1 }).select("folio");
  if (!ultimo?.folio) return "RPT-001";
  const num = parseInt(ultimo.folio.split("-")[1] ?? "0") + 1;
  return `RPT-${String(num).padStart(3, "0")}`;
}

/** Lectura: developer/gerencia, o un usuario "cliente" con el permiso "auditoria" (solo lectura). */
export async function accesoLectura(req, res, next) {
  try {
    if (["developer", "gerencia"].includes(req.userRol)) { req.soloLectura = false; return next(); }
    const u = await User.findById(req.userId).select("permisos activo").lean();
    if (u && u.activo !== false && (u.permisos ?? []).includes("auditoria")) { req.soloLectura = true; return next(); }
    return res.status(403).json({ message: "No tienes permiso para ver esto" });
  } catch { return res.status(500).json({ message: "Error en el servidor" }); }
}

// Datos calculados: días que lleva abierto o que tardó en cerrarse
function enriquecer(r) {
  const o = typeof r.toObject === "function" ? r.toObject() : r;
  const ini = new Date(o.createdAt).getTime();
  const fin = o.estatus === "cerrado" && o.fechaCierre ? new Date(o.fechaCierre).getTime() : Date.now();
  return { ...o, tipo: o.tipo ?? "reporte", dias: redondear((fin - ini) / DIA) };
}

export async function getReportes(req, res) {
  try {
    const filtro = {};
    if (req.userRol === "cliente") {
      const user = await User.findById(req.userId);
      if ((user?.permisos ?? []).includes("auditoria")) { /* Dicka: ve todo, sin editar */ }
      else {
        if (!user?.clienteRef) return res.json([]);
        filtro.cliente = user.clienteRef;
      }
    }
    const reportes = await ReporteCliente.find(filtro)
      .populate("cliente", "nombre")
      .populate("creadoPor", "nombre")
      .populate("responsable", "nombre")
      .populate("montacargas", "numeroEconomico marca modelo")
      .populate("historial.usuario", "nombre")
      .sort({ createdAt: -1 });
    res.json(reportes.map(enriquecer));
  } catch (e) {
    res.status(500).json({ message: "Error en el servidor" });
  }
}

export async function crearReporte(req, res) {
  try {
    const { descripcion, montacargasId, foto } = req.body;
    const tipo = TIPOS.includes(req.body?.tipo) ? req.body.tipo : "reporte";
    if (!descripcion?.trim()) return res.status(400).json({ message: "La descripción es requerida" });

    const user = await User.findById(req.userId);
    if (!user?.clienteRef) return res.status(400).json({ message: "Usuario sin cliente asignado" });

    if (montacargasId) {
      const monta = await Montacargas.findById(montacargasId);
      if (!monta || String(monta.clienteActual) !== String(user.clienteRef)) {
        return res.status(400).json({ message: "Montacargas no válido para este cliente" });
      }
    }

    let reporte = null;
    for (let intento = 0; intento < 3 && !reporte; intento++) {
      const folio = await generarFolio();
      try {
        reporte = await ReporteCliente.create({
          folio, tipo,
          cliente:     user.clienteRef,
          creadoPor:   req.userId,
          montacargas: montacargasId ?? null,
          descripcion: descripcion.trim(),
          foto:        foto ?? null,
          historial:   [{ fecha: new Date(), usuario: req.userId, evento: `Registrado por el cliente (${tipo === "queja" ? "queja" : tipo === "reclamacion" ? "reclamación" : "reporte"})` }],
        });
      } catch (e) { if (e?.code !== 11000 || intento === 2) throw e; }
    }

    await reporte.populate([
      { path: "cliente",     select: "nombre" },
      { path: "creadoPor",   select: "nombre" },
      { path: "montacargas", select: "numeroEconomico marca modelo" },
    ]);

    try {
      const destinatarios = (process.env.REPORTES_NOTIFICAR || "admin@pipsamontacargas.com,supervisor@pipsamontacargas.com")
        .split(",").map(s => s.trim()).filter(Boolean).map(email => ({ nombre: email.split("@")[0], email }));
      await enviarEmailReporteCliente(destinatarios, reporte);
    } catch (mailErr) {
      console.error("Error enviando email de reporte:", mailErr.message);
    }

    res.status(201).json(enriquecer(reporte));
  } catch (e) {
    console.error(e);
    res.status(500).json({ message: "Error en el servidor" });
  }
}

// ── PUT /:id { estatus, notaInterna, responsable, accionTomada, respuestaCliente } ──
export async function actualizarEstatus(req, res) {
  try {
    const b = req.body ?? {};
    const r = await ReporteCliente.findById(req.params.id);
    if (!r) return res.status(404).json({ message: "Reporte no encontrado" });

    const previo = r.estatus;
    const nuevo = b.estatus === undefined ? previo : b.estatus;
    if (!ESTATUS.includes(nuevo)) return res.status(400).json({ message: "Estatus inválido" });

    const texto = (v) => String(v ?? "").trim().slice(0, 1000);
    if (b.notaInterna !== undefined) r.notaInterna = texto(b.notaInterna);
    if (b.accionTomada !== undefined) r.accionTomada = texto(b.accionTomada);
    if (b.respuestaCliente !== undefined) r.respuestaCliente = texto(b.respuestaCliente);

    const eventos = [];
    if (b.responsable !== undefined) {
      const id = b.responsable || null;
      if (String(id ?? "") !== String(r.responsable ?? "")) {
        if (id) {
          const u = await User.findById(id).select("nombre rol");
          if (!u || u.rol === "cliente") return res.status(400).json({ message: "Responsable no válido" });
          eventos.push(`Responsable asignado: ${u.nombre}`);
        } else eventos.push("Responsable retirado");
        r.responsable = id;
      }
    }

    const formal = esFormal(r.tipo ?? "reporte");
    if (formal && nuevo !== "abierto" && !r.responsable) return res.status(400).json({ message: "Asigna un responsable para atender esta queja o reclamación." });
    if (formal && nuevo === "cerrado") {
      if (r.accionTomada.length < 5) return res.status(400).json({ message: "Para cerrar, escribe la acción tomada." });
      if (r.respuestaCliente.length < 5) return res.status(400).json({ message: "Para cerrar, escribe la respuesta dada al cliente." });
    }

    if (nuevo !== previo) {
      const etiqueta = { abierto: "abierto", en_proceso: "en proceso", cerrado: "cerrado" };
      eventos.unshift(previo === "cerrado" ? `Reabierto (${etiqueta[previo]} → ${etiqueta[nuevo]})` : `Estatus: ${etiqueta[previo]} → ${etiqueta[nuevo]}`);
      r.estatus = nuevo;
      if (previo === "abierto" && !r.fechaAtencion) r.fechaAtencion = new Date();
      if (nuevo === "cerrado") { r.fechaCierre = new Date(); r.cerradoPor = req.userId; }
      else if (previo === "cerrado") { r.fechaCierre = null; r.cerradoPor = null; }
    }
    for (const evento of eventos) r.historial.push({ fecha: new Date(), usuario: req.userId, evento });

    await r.save();
    await r.populate([
      { path: "cliente", select: "nombre" }, { path: "responsable", select: "nombre" },
      { path: "montacargas", select: "numeroEconomico marca modelo" }, { path: "historial.usuario", select: "nombre" },
    ]);
    res.json(enriquecer(r));
  } catch (e) {
    console.error("[reportes/actualizar]", e);
    res.status(500).json({ message: "Error en el servidor" });
  }
}

export async function getMontacargasCliente(req, res) {
  try {
    const user = await User.findById(req.userId);
    if (!user?.clienteRef) return res.json([]);
    const montas = await Montacargas.find({ clienteActual: user.clienteRef, estatus: { $ne: "vendido" } })
      .select("numeroEconomico marca modelo serie");
    res.json(montas);
  } catch (e) {
    res.status(500).json({ message: "Error en el servidor" });
  }
}

// ── GET /responsables ── personal que puede atender un caso
export async function getResponsables(req, res) {
  try {
    const us = await User.find({ rol: { $ne: "cliente" }, activo: { $ne: false } }).select("nombre rol").sort({ nombre: 1 }).lean();
    res.json(us);
  } catch { res.status(500).json({ message: "Error en el servidor" }); }
}

// ── Indicadores ──
async function calcularIndicadores(mes) {
  const todos = await ReporteCliente.find({}).select("tipo estatus createdAt fechaCierre").lean();
  const formales = todos;                                         // todos cuentan: reportes, quejas y reclamaciones
  const ahora = Date.now();
  const abiertas = formales.filter(r => r.estatus === "abierto").length;
  const enProceso = formales.filter(r => r.estatus === "en_proceso").length;
  const cerradas = formales.filter(r => r.estatus === "cerrado");
  const conTiempo = cerradas.filter(r => r.fechaCierre);
  const prom = conTiempo.length ? redondear(conTiempo.reduce((s, r) => s + (new Date(r.fechaCierre) - new Date(r.createdAt)) / DIA, 0) / conTiempo.length) : null;
  const mas15 = formales.filter(r => r.estatus !== "cerrado" && (ahora - new Date(r.createdAt)) / DIA > 15).length;
  const base = { total: formales.length, abiertas, enProceso, cerradas: cerradas.length, promedioCierreDias: prom, abiertasMas15d: mas15,
    porTipo: { reporte: formales.filter(r => (r.tipo ?? "reporte") === "reporte").length, queja: formales.filter(r => r.tipo === "queja").length, reclamacion: formales.filter(r => r.tipo === "reclamacion").length } };
  if (mes) {
    base.nuevasEnMes = formales.filter(r => mesMexico(new Date(r.createdAt).getTime()) === mes).length;
    base.cerradasEnMes = cerradas.filter(r => r.fechaCierre && mesMexico(new Date(r.fechaCierre).getTime()) === mes).length;
  }
  return base;
}

export async function getResumenQuejas(req, res) {
  try { res.json(await calcularIndicadores(mesMexico())); }
  catch { res.status(500).json({ message: "Error en el servidor" }); }
}

export async function getRevisiones(req, res) {
  try {
    const rows = await RevisionQuejas.find({}).populate("revisadoPor", "nombre").sort({ mes: -1 }).lean();
    res.json(rows);
  } catch { res.status(500).json({ message: "Error en el servidor" }); }
}

// ── POST /revisiones { mes?, observaciones? } ── deja constancia de la revisión mensual
export async function crearRevision(req, res) {
  try {
    const mes = String(req.body?.mes ?? mesMexico());
    if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(mes)) return res.status(400).json({ message: "Mes inválido (AAAA-MM)." });
    if (mes > mesMexico()) return res.status(400).json({ message: "No se puede registrar la revisión de un mes futuro." });
    if (await RevisionQuejas.findOne({ mes }).select("_id").lean()) return res.status(409).json({ message: `La revisión de ${mes} ya está registrada.` });
    const ind = await calcularIndicadores(mes);
    const rev = await RevisionQuejas.create({
      mes, revisadoPor: req.userId, observaciones: String(req.body?.observaciones ?? "").trim().slice(0, 1000),
      abiertas: ind.abiertas, enProceso: ind.enProceso, cerradasEnMes: ind.cerradasEnMes, nuevasEnMes: ind.nuevasEnMes,
      abiertasMas15d: ind.abiertasMas15d, promedioCierreDias: ind.promedioCierreDias,
    });
    res.status(201).json(rev);
  } catch (e) {
    console.error("[reportes/crearRevision]", e);
    res.status(500).json({ message: "No se pudo registrar la revisión" });
  }
}