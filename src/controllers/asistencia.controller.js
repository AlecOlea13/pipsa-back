/**
 * controllers/asistencia.controller.js  →  src/controllers/asistencia.controller.js
 * Etapa 1: importación (vista previa + confirmación por lotes) y consulta de checadas.
 * Registro y control interno de asistencia: no es un sistema certificado.
 */
import crypto from "crypto";
import mongoose from "mongoose";
import User from "../models/User.js";
import Checada from "../models/ChecadaAsistencia.js";
import Importacion from "../models/ImportacionAsistencia.js";
import { resumirDia, ahoraMexico } from "../utils/asistenciaResumen.js";
import { horarioPara, jornadaDelDia } from "../utils/asistenciaHorario.js";
import Horario from "../models/HorarioAsistencia.js";
import Descanso from "../models/DescansoAsistencia.js";

const RE_HORA = /^(\d{4})-(\d{2})-(\d{2}) (\d{2}):(\d{2}):(\d{2})$/;
const RE_FECHA = /^\d{4}-\d{2}-\d{2}$/;
const MAX_FILAS_LOTE = 1500;

// ── Helpers ──────────────────────────────────────────────────────────────
/** ID de persona = TEXTO. Solo se quita UN apóstrofo inicial (lo agrega la exportación); los ceros se conservan. */
export const limpiarId = (v) => String(v ?? "").trim().replace(/^'/, "");

const sinAcentos = (s) => String(s ?? "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
export const tipoDeEstado = (estado) => {
  const e = sinAcentos(estado);
  if (e.includes("entrada")) return "entrada";
  if (e.includes("salida")) return "salida";
  return "otro";
};

/** Valida y normaliza una fila. Devuelve { ok, error?, fila? } */
export function prepararFila(f) {
  const idPersona = limpiarId(f?.id);
  if (!idPersona) return { ok: false, error: "Sin ID de persona" };
  const m = RE_HORA.exec(String(f?.hora ?? "").trim());
  if (!m) return { ok: false, error: `Hora inválida: "${f?.hora ?? ""}"` };
  const [, y, mo, d, h, mi, s] = m;
  const fechaLocal = `${y}-${mo}-${d}`, horaLocal = `${h}:${mi}:${s}`;
  // El archivo no trae zona horaria: se interpreta como hora de México (UTC-6, sin horario de verano).
  const fechaHora = new Date(`${fechaLocal}T${horaLocal}-06:00`);
  if (isNaN(fechaHora.getTime())) return { ok: false, error: `Fecha inválida: "${f.hora}"` };
  const estadoOriginal = String(f?.estado ?? "").trim();
  const puntoVerificacion = String(f?.punto ?? "").trim();
  const huella = crypto.createHash("sha1")
    .update(`${idPersona}|${fechaLocal} ${horaLocal}|${estadoOriginal}|${puntoVerificacion}`).digest("hex");
  return {
    ok: true,
    fila: {
      idPersona, nombreEnArchivo: String(f?.nombre ?? "").trim(), departamento: String(f?.depto ?? "").trim(),
      fechaLocal, horaLocal, fechaHora, estadoOriginal, tipo: tipoDeEstado(estadoOriginal), puntoVerificacion,
      fuenteDatos: String(f?.fuente ?? "").trim(), fuente: "ivms-csv", huella,
      crudo: f?.crudo && typeof f.crudo === "object" ? f.crudo : null,
    },
  };
}

const enLotes = (arr, n) => { const out = []; for (let i = 0; i < arr.length; i += n) out.push(arr.slice(i, i + n)); return out; };
async function huellasExistentes(huellas) {
  const set = new Set();
  for (const lote of enLotes(huellas, 1000)) {
    const r = await Checada.find({ huella: { $in: lote } }).select("huella").lean();
    r.forEach((x) => set.add(x.huella));
  }
  return set;
}

// ── POST /importar/preview  { filas:[{id,nombre,hora,estado,punto}], sha256? } ── NO escribe nada
export async function previewImportacion(req, res) {
  try {
    const filas = Array.isArray(req.body?.filas) ? req.body.filas : [];
    if (!filas.length) return res.status(400).json({ message: "El archivo no trae filas." });
    if (filas.length > 20000) return res.status(400).json({ message: "Archivo demasiado grande (máx. 20,000 filas por importación)." });

    const validas = [], invalidas = [];
    filas.forEach((f, i) => {
      const r = prepararFila(f);
      if (r.ok) validas.push(r.fila); else invalidas.push({ fila: i + 2, motivo: r.error }); // +2: encabezado + base 1
    });

    const existentes = await huellasExistentes([...new Set(validas.map((v) => v.huella))]);
    const vistas = new Set();
    let nuevas = 0, duplicadas = 0;
    const porPersona = new Map();
    const estados = {};
    for (const v of validas) {
      const dup = existentes.has(v.huella) || vistas.has(v.huella);
      vistas.add(v.huella);
      dup ? duplicadas++ : nuevas++;
      const p = porPersona.get(v.idPersona) ?? { idPersona: v.idPersona, nombreEnArchivo: v.nombreEnArchivo, filas: 0, nuevas: 0 };
      p.filas++; if (!dup) p.nuevas++;
      porPersona.set(v.idPersona, p);
      estados[v.estadoOriginal || "(vacío)"] = (estados[v.estadoOriginal || "(vacío)"] ?? 0) + 1;
    }

    const usuarios = await User.find({ idChecador: { $in: [...porPersona.keys()] } }).select("nombre rol idChecador").lean();
    const porId = Object.fromEntries(usuarios.map((u) => [u.idChecador, u]));
    const personas = [...porPersona.values()]
      .map((p) => ({ ...p, usuario: porId[p.idPersona] ? { _id: porId[p.idPersona]._id, nombre: porId[p.idPersona].nombre } : null }))
      .sort((a, b) => a.idPersona.localeCompare(b.idPersona));

    const fechas = validas.map((v) => v.fechaLocal).sort();
    const previo = req.body?.sha256 ? await Importacion.findOne({ sha256: String(req.body.sha256), estado: "completo" })
      .select("archivo createdAt").lean() : null;

    res.json({
      total: filas.length, validas: validas.length, invalidas: invalidas.slice(0, 50), totalInvalidas: invalidas.length,
      nuevas, duplicadas, desde: fechas[0] ?? "", hasta: fechas[fechas.length - 1] ?? "",
      personas, sinEmpleado: personas.filter((p) => !p.usuario).length, estados,
      archivoYaImportado: previo ? { archivo: previo.archivo, fecha: previo.createdAt } : null,
    });
  } catch (e) {
    console.error("[asistencia/preview]", e);
    res.status(500).json({ message: "Error al generar la vista previa" });
  }
}

// ── POST /importar/lote  { archivo, sha256, totalFilas, desde, hasta } ──
export async function crearLote(req, res) {
  try {
    const { archivo, sha256, totalFilas, desde, hasta } = req.body ?? {};
    const lote = await Importacion.create({
      archivo: String(archivo ?? "").slice(0, 200), sha256: String(sha256 ?? ""),
      totalFilas: Number(totalFilas) || 0,
      desde: RE_FECHA.test(desde) ? desde : "", hasta: RE_FECHA.test(hasta) ? hasta : "",
      importadoPor: req.userId,
    });
    res.status(201).json(lote);
  } catch (e) {
    console.error("[asistencia/crearLote]", e);
    res.status(500).json({ message: "Error al iniciar la importación" });
  }
}

// ── POST /importar/lote/:id/filas  { filas:[{id,nombre,depto,hora,estado,punto,fuente,crudo}] } ──
export async function guardarFilas(req, res) {
  try {
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) return res.status(400).json({ message: "Lote inválido" });
    const lote = await Importacion.findById(id);
    if (!lote) return res.status(404).json({ message: "Lote no encontrado" });
    if (String(lote.importadoPor) !== String(req.userId)) return res.status(403).json({ message: "Este lote es de otro usuario" });

    const filas = Array.isArray(req.body?.filas) ? req.body.filas : [];
    if (!filas.length || filas.length > MAX_FILAS_LOTE)
      return res.status(400).json({ message: `Envía entre 1 y ${MAX_FILAS_LOTE} filas por petición.` });

    let invalidas = 0;
    const ops = [];
    for (const f of filas) {
      const r = prepararFila(f);
      if (!r.ok) { invalidas++; continue; }
      // $setOnInsert: si ya existe (misma huella) NO se toca; el original queda intacto.
      ops.push({ updateOne: { filter: { huella: r.fila.huella }, update: { $setOnInsert: { ...r.fila, lote: lote._id } }, upsert: true } });
    }
    let insertadas = 0;
    if (ops.length) {
      const r = await Checada.bulkWrite(ops, { ordered: false });
      insertadas = r.upsertedCount ?? 0;
    }
    const duplicadas = ops.length - insertadas;
    await Importacion.updateOne({ _id: lote._id }, { $inc: { insertadas, duplicadas, invalidas } });
    res.json({ insertadas, duplicadas, invalidas });
  } catch (e) {
    console.error("[asistencia/guardarFilas]", e);
    res.status(500).json({ message: "Error al guardar las checadas" });
  }
}

// ── POST /importar/lote/:id/cerrar ──
export async function cerrarLote(req, res) {
  try {
    const lote = await Importacion.findOneAndUpdate({ _id: req.params.id, importadoPor: req.userId }, { estado: "completo" }, { new: true });
    if (!lote) return res.status(404).json({ message: "Lote no encontrado" });
    res.json(lote);
  } catch (e) { res.status(500).json({ message: "Error en el servidor" }); }
}

// ── GET /lotes ──
export async function getLotes(req, res) {
  try {
    const lotes = await Importacion.find().populate("importadoPor", "nombre").sort({ createdAt: -1 }).limit(30).lean();
    res.json(lotes);
  } catch (e) { res.status(500).json({ message: "Error en el servidor" }); }
}

// ── GET /empleados ── usuarios que son empleados (todo menos clientes) y su ID de checador
export async function getEmpleados(req, res) {
  try {
    const us = await User.find({ rol: { $ne: "cliente" } }).select("nombre rol idChecador activo").sort({ nombre: 1 }).lean();
    res.json(us);
  } catch (e) { res.status(500).json({ message: "Error en el servidor" }); }
}

// ── GET /checadas?usuarioId=&sinAsignar=1&desde=AAAA-MM-DD&hasta=AAAA-MM-DD ──
export async function getChecadas(req, res) {
  try {
    const { usuarioId, desde, hasta, sinAsignar } = req.query;
    const filtro = {};
    if (desde || hasta) {
      if ((desde && !RE_FECHA.test(desde)) || (hasta && !RE_FECHA.test(hasta)))
        return res.status(400).json({ message: "Fechas inválidas (AAAA-MM-DD)." });
      filtro.fechaLocal = { ...(desde ? { $gte: desde } : {}), ...(hasta ? { $lte: hasta } : {}) };
    }
    const conId = await User.find({ idChecador: { $exists: true, $ne: "" } }).select("nombre idChecador").lean();
    const nombrePorId = Object.fromEntries(conId.map((u) => [u.idChecador, u.nombre]));

    if (usuarioId) {
      if (!mongoose.isValidObjectId(usuarioId)) return res.status(400).json({ message: "Usuario inválido" });
      const u = await User.findById(usuarioId).select("nombre idChecador").lean();
      if (!u) return res.status(404).json({ message: "Usuario no encontrado" });
      if (!u.idChecador) return res.json({ checadas: [], aviso: "Este usuario no tiene ID de checador asignado." });
      filtro.idPersona = u.idChecador;
    } else if (sinAsignar === "1") {
      filtro.idPersona = { $nin: Object.keys(nombrePorId) };
    }

    const LIMITE = 3000;
    const rows = await Checada.find(filtro).sort({ fechaLocal: 1, horaLocal: 1 }).limit(LIMITE + 1).lean();
    const truncado = rows.length > LIMITE;
    const checadas = rows.slice(0, LIMITE).map((c) => ({
      _id: c._id, idPersona: c.idPersona, empleado: nombrePorId[c.idPersona] ?? null, nombreEnArchivo: c.nombreEnArchivo,
      fechaLocal: c.fechaLocal, horaLocal: c.horaLocal, estado: c.estadoOriginal, tipo: c.tipo,
      puntoVerificacion: c.puntoVerificacion, fuente: c.fuente,
    }));
    res.json({ checadas, truncado });
  } catch (e) {
    console.error("[asistencia/getChecadas]", e);
    res.status(500).json({ message: "Error al consultar las checadas" });
  }
}

// ── GET /resumen?usuarioId=&sinAsignar=1&desde=&hasta=&soloRevisar=1 ──
// Un renglón por empleado y día CON checadas. Los días sin ninguna checada no se listan ni se tratan como falta.
export async function getResumen(req, res) {
  try {
    const { usuarioId, desde, hasta, sinAsignar, soloRevisar } = req.query;
    if (!RE_FECHA.test(desde ?? "") || !RE_FECHA.test(hasta ?? ""))
      return res.status(400).json({ message: "Indica desde y hasta (AAAA-MM-DD)." });
    if (desde > hasta) return res.status(400).json({ message: "La fecha inicial es posterior a la final." });
    if ((new Date(hasta) - new Date(desde)) / 86400000 > 93)
      return res.status(400).json({ message: "El rango máximo es de 93 días." });

    const conId = await User.find({ idChecador: { $exists: true, $ne: "" } }).select("nombre idChecador").lean();
    const porId = Object.fromEntries(conId.map((u) => [u.idChecador, u]));
    const filtro = { fechaLocal: { $gte: desde, $lte: hasta } };
    if (usuarioId) {
      if (!mongoose.isValidObjectId(usuarioId)) return res.status(400).json({ message: "Usuario inválido" });
      const u = await User.findById(usuarioId).select("idChecador").lean();
      if (!u?.idChecador) return res.json({ filas: [], totales: {}, aviso: "Este usuario no tiene ID de checador asignado." });
      filtro.idPersona = u.idChecador;
    } else if (sinAsignar === "1") {
      filtro.idPersona = { $nin: Object.keys(porId) };
    }

    const LIMITE = 20000;
    const rows = await Checada.find(filtro).select("idPersona nombreEnArchivo fechaLocal horaLocal tipo").sort({ fechaLocal: 1, horaLocal: 1 }).limit(LIMITE + 1).lean();
    if (rows.length > LIMITE) return res.status(400).json({ message: "Demasiadas checadas en el rango: acórtalo." });

    const grupos = new Map();
    for (const c of rows) {
      const k = `${c.idPersona}|${c.fechaLocal}`;
      if (!grupos.has(k)) grupos.set(k, { idPersona: c.idPersona, nombreEnArchivo: c.nombreEnArchivo, fecha: c.fechaLocal, lista: [] });
      grupos.get(k).lista.push(c);
    }

    const [horarios, descansosDb] = await Promise.all([
      Horario.find({ activo: true }).lean(),
      Descanso.find({ fecha: { $gte: desde, $lte: hasta } }).select("usuario fecha").lean(),
    ]);
    const descansos = new Set(descansosDb.map((d) => `${d.usuario}|${d.fecha}`));

    const { hoy, hora } = ahoraMexico();
    let filas = [...grupos.values()].map((g) => {
      const u = porId[g.idPersona];
      const jornada = u ? jornadaDelDia(horarioPara(horarios, u._id, g.fecha), descansos, u._id, g.fecha)
                        : { tipo: "sin_horario", entrada: null, salida: null, horario: null };
      return {
        idPersona: g.idPersona,
        empleado: u?.nombre ?? null,
        nombreEnArchivo: g.nombreEnArchivo,
        ...resumirDia(g.lista, { fecha: g.fecha, hoy, hora, jornada }),
      };
    });
    const totales = { dias: filas.length, completo: 0, en_curso: 0, sin_salida: 0, sin_entrada: 0, irregular: 0, porRevisar: 0 };
    for (const f of filas) { totales[f.estado]++; if (f.porRevisar) totales.porRevisar++; }
    if (soloRevisar === "1") filas = filas.filter((f) => f.porRevisar);
    filas.sort((a, b) => (a.empleado ?? a.nombreEnArchivo ?? "").localeCompare(b.empleado ?? b.nombreEnArchivo ?? "") || a.fecha.localeCompare(b.fecha));
    res.json({ filas, totales });
  } catch (e) {
    console.error("[asistencia/getResumen]", e);
    res.status(500).json({ message: "Error al generar el resumen" });
  }
}