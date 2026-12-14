/** controllers/horario.controller.js  →  src/controllers/horario.controller.js
 *  Horarios con vigencia y descansos (rotación de sábados). Solo developer/gerencia. */
import mongoose from "mongoose";
import Horario from "../models/HorarioAsistencia.js";
import Descanso from "../models/DescansoAsistencia.js";
import { generarRotacion } from "../utils/asistenciaHorario.js";

const RE_FECHA = /^\d{4}-\d{2}-\d{2}$/;
const RE_HORA = /^([01]\d|2[0-3]):[0-5]\d$/;

function limpiarHorario(b) {
  if (!String(b.nombre ?? "").trim()) throw new Error("Escribe un nombre para el horario");
  if (!RE_FECHA.test(b.vigenteDesde ?? "")) throw new Error("Indica desde cuándo es vigente (AAAA-MM-DD)");
  if (b.vigenteHasta && (!RE_FECHA.test(b.vigenteHasta) || b.vigenteHasta < b.vigenteDesde)) throw new Error("La fecha final de vigencia no es válida");
  const dias = [];
  for (let d = 0; d < 7; d++) {
    const x = (b.dias ?? []).find((y) => Number(y.dia) === d) ?? { dia: d, laborable: false };
    const laborable = x.laborable === true;
    if (laborable && (!RE_HORA.test(x.entrada ?? "") || !RE_HORA.test(x.salida ?? "") || x.salida <= x.entrada))
      throw new Error(`Revisa la hora de entrada y salida del día ${d}`);
    dias.push({ dia: d, laborable, entrada: laborable ? x.entrada : "", salida: laborable ? x.salida : "" });
  }
  const usuarios = (b.usuarios ?? []).filter((u) => mongoose.isValidObjectId(u));
  return { nombre: String(b.nombre).trim(), vigenteDesde: b.vigenteDesde, vigenteHasta: b.vigenteHasta || "", usuarios, dias, notas: String(b.notas ?? "").slice(0, 500) };
}

export async function getHorarios(req, res) {
  try { res.json(await Horario.find({ activo: true }).populate("usuarios", "nombre").sort({ vigenteDesde: -1 }).lean()); }
  catch { res.status(500).json({ message: "Error en el servidor" }); }
}
export async function crearHorario(req, res) {
  try { res.status(201).json(await Horario.create({ ...limpiarHorario(req.body), creadoPor: req.userId })); }
  catch (e) { res.status(400).json({ message: e.message }); }
}
export async function actualizarHorario(req, res) {
  try {
    const h = await Horario.findByIdAndUpdate(req.params.id, limpiarHorario(req.body), { new: true });
    if (!h) return res.status(404).json({ message: "Horario no encontrado" });
    res.json(h);
  } catch (e) { res.status(400).json({ message: e.message }); }
}
export async function eliminarHorario(req, res) {
  try {
    const h = await Horario.findByIdAndUpdate(req.params.id, { activo: false }, { new: true });
    if (!h) return res.status(404).json({ message: "Horario no encontrado" });
    res.json({ ok: true });
  } catch { res.status(500).json({ message: "Error en el servidor" }); }
}

// ── Descansos ──
export async function getDescansos(req, res) {
  try {
    const { desde, hasta } = req.query;
    const f = {};
    if (desde || hasta) f.fecha = { ...(desde ? { $gte: desde } : {}), ...(hasta ? { $lte: hasta } : {}) };
    res.json(await Descanso.find(f).populate("usuario", "nombre").sort({ fecha: 1 }).lean());
  } catch { res.status(500).json({ message: "Error en el servidor" }); }
}

/** POST /descansos/rotacion { grupos:[[userId…],[userId…]], primerSabado, hasta }
 *  El grupo 1 descansa el primerSabado, el grupo 2 el siguiente sábado, y así alternando. No duplica los ya existentes. */
export async function crearRotacion(req, res) {
  try {
    const { grupos, primerSabado, hasta } = req.body ?? {};
    if (!Array.isArray(grupos) || grupos.length < 2 || grupos.some((g) => !Array.isArray(g) || !g.length))
      return res.status(400).json({ message: "Indica al menos dos grupos con empleados" });
    if (!RE_FECHA.test(primerSabado ?? "") || !RE_FECHA.test(hasta ?? "") || hasta < primerSabado)
      return res.status(400).json({ message: "Fechas inválidas" });
    if ((new Date(hasta) - new Date(primerSabado)) / 86400000 > 400) return res.status(400).json({ message: "Rango demasiado largo (máx. ~1 año)" });
    const todos = grupos.flat();
    if (new Set(todos.map(String)).size !== todos.length) return res.status(400).json({ message: "Un empleado no puede estar en dos grupos" });
    if (todos.some((u) => !mongoose.isValidObjectId(u))) return res.status(400).json({ message: "Empleado inválido" });

    const plan = generarRotacion({ primerSabado, hasta, numGrupos: grupos.length });
    const ops = [];
    for (const { grupo, fecha } of plan)
      for (const u of grupos[grupo])
        ops.push({ updateOne: { filter: { usuario: u, fecha }, update: { $setOnInsert: { usuario: u, fecha, motivo: "Rotación de sábados", creadoPor: req.userId } }, upsert: true } });
    const r = await Descanso.bulkWrite(ops, { ordered: false });
    res.status(201).json({ sabados: plan.length, creados: r.upsertedCount ?? 0, yaExistian: ops.length - (r.upsertedCount ?? 0) });
  } catch (e) { res.status(400).json({ message: e.message }); }
}

export async function eliminarDescanso(req, res) {
  try {
    const d = await Descanso.findByIdAndDelete(req.params.id);
    if (!d) return res.status(404).json({ message: "No encontrado" });
    res.json({ ok: true });
  } catch { res.status(500).json({ message: "Error en el servidor" }); }
}