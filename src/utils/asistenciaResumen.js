/**
 * utils/asistenciaResumen.js  →  src/utils/asistenciaResumen.js
 * Resumen diario de checadas. REGLAS:
 *  - Nunca inventa checadas ni convierte una checada faltante en falta laboral: solo MARCA el día "por revisar".
 *  - Una doble checada a los pocos segundos (mismo tipo) cuenta como una sola para el análisis; las originales no se tocan.
 *  - El día de HOY no se marca "salida faltante" mientras no termine la jornada.
 * Registro interno de apoyo; no es un sistema certificado de cumplimiento laboral.
 */

export const FIN_JORNADA_DEFAULT = "18:00";   // etapa 3: se sustituye por el horario configurado de cada empleado
export const VENTANA_REPETIDA_SEG = 120;      // dos checadas iguales dentro de este lapso = repetida

const aSeg = (h) => { const [a, b, c] = String(h).split(":").map(Number); return a * 3600 + (b || 0) * 60 + (c || 0); };
const hhmm = (h) => String(h).slice(0, 5);

/** Hora actual de México (UTC-6 sin horario de verano): { hoy:"AAAA-MM-DD", hora:"HH:MM:SS" } */
export function ahoraMexico(ms = Date.now()) {
  const iso = new Date(ms - 6 * 3600 * 1000).toISOString();
  return { hoy: iso.slice(0, 10), hora: iso.slice(11, 19) };
}

/**
 * @param checadas  checadas de UN empleado en UN día: [{ horaLocal, tipo, ... }]
 * @param ctx       { fecha, hoy, hora, jornada }   jornada = resultado de jornadaDelDia() (opcional)
 */
export function resumirDia(checadas, ctx) {
  const orden = [...checadas].sort((a, b) => a.horaLocal.localeCompare(b.horaLocal));
  const detalle = [];       // todas, con marca de repetida
  const seq = [];           // secuencia analizada (sin repetidas y sin "otro")
  for (const c of orden) {
    let repetida = false;
    if (c.tipo === "entrada" || c.tipo === "salida") {
      const prev = seq[seq.length - 1];
      if (prev && prev.tipo === c.tipo && aSeg(c.horaLocal) - aSeg(prev.horaLocal) <= VENTANA_REPETIDA_SEG) repetida = true;
      else seq.push(c);
    }
    detalle.push({ hora: c.horaLocal, tipo: c.tipo, repetida });
  }

  const finJ = ctx.jornada?.salida ?? ctx.finJornada ?? FIN_JORNADA_DEFAULT;
  const esHoy = ctx.fecha === ctx.hoy;
  const jornadaEnCurso = esHoy && aSeg(ctx.hora) < aSeg(finJ + ":00");

  const primeraEntrada = seq.find((c) => c.tipo === "entrada")?.horaLocal ?? null;
  const ultimaSalida = [...seq].reverse().find((c) => c.tipo === "salida")?.horaLocal ?? null;
  const alterna = seq.every((c, i) => i === 0 || c.tipo !== seq[i - 1].tipo);

  let estado, motivo = "";
  if (seq.length === 0) {
    estado = "irregular"; motivo = "Solo hay checadas sin tipo de entrada/salida";
  } else if (!alterna) {
    const i = seq.findIndex((c, k) => k > 0 && c.tipo === seq[k - 1].tipo);
    estado = "irregular";
    motivo = `Dos ${seq[i].tipo === "entrada" ? "entradas" : "salidas"} seguidas (${hhmm(seq[i - 1].horaLocal)} y ${hhmm(seq[i].horaLocal)})`;
  } else if (seq[0].tipo === "salida") {
    estado = "sin_entrada"; motivo = `Hay salida a las ${hhmm(seq[0].horaLocal)} pero no entrada`;
  } else if (seq[seq.length - 1].tipo === "entrada") {
    const ult = hhmm(seq[seq.length - 1].horaLocal);
    if (jornadaEnCurso) { estado = "en_curso"; motivo = `Jornada en curso (la salida se espera después de las ${finJ})`; }
    else { estado = "sin_salida"; motivo = `Entrada a las ${ult} sin salida registrada`; }
  } else {
    estado = "completo";
  }

  let permanenciaMin = null;
  if (estado === "completo" && primeraEntrada && ultimaSalida && aSeg(ultimaSalida) > aSeg(primeraEntrada))
    permanenciaMin = Math.round((aSeg(ultimaSalida) - aSeg(primeraEntrada)) / 60);

  return {
    fecha: ctx.fecha, jornada: ctx.jornada ?? { tipo: "sin_horario", entrada: null, salida: null, horario: null }, estado, motivo, porRevisar: ["sin_salida", "sin_entrada", "irregular"].includes(estado),
    primeraEntrada, ultimaSalida, permanenciaMin,
    totalChecadas: checadas.length, repetidas: detalle.filter((d) => d.repetida).length, checadas: detalle,
  };
}