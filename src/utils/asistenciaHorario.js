/**
 * utils/asistenciaHorario.js  →  src/utils/asistenciaHorario.js
 * Resolución de horarios (con fecha de vigencia) y descansos de rotación. Funciones puras.
 * El horario sirve para saber qué se espera de cada día; NO calcula retardos, descuentos ni nómina.
 */
export const diaSemana = (fecha) => new Date(`${fecha}T12:00:00Z`).getUTCDay(); // 0=dom … 6=sáb

/**
 * Horario que aplica a un empleado en una fecha.
 * Vigente = vigenteDesde <= fecha <= vigenteHasta (vacío = sin fin). Si hay uno específico para el empleado, gana al general;
 * entre varios, el de vigenteDesde más reciente.
 */
export function horarioPara(horarios, usuarioId, fecha) {
  const vig = horarios.filter((h) => h.activo !== false && h.vigenteDesde <= fecha && (!h.vigenteHasta || fecha <= h.vigenteHasta));
  const propios = vig.filter((h) => h.usuarios?.length && h.usuarios.map(String).includes(String(usuarioId)));
  const pool = propios.length ? propios : vig.filter((h) => !h.usuarios?.length);
  pool.sort((a, b) => b.vigenteDesde.localeCompare(a.vigenteDesde));
  return pool[0] ?? null;
}

/** Qué se espera ese día: { tipo: laborable|descanso|no_laborable|sin_horario, entrada, salida, horario } */
export function jornadaDelDia(horario, descansos /* Set "usuarioId|fecha" */, usuarioId, fecha) {
  if (!horario) return { tipo: "sin_horario", entrada: null, salida: null, horario: null };
  if (descansos?.has(`${usuarioId}|${fecha}`)) return { tipo: "descanso", entrada: null, salida: null, horario: horario.nombre };
  const d = (horario.dias ?? []).find((x) => x.dia === diaSemana(fecha));
  if (!d || !d.laborable) return { tipo: "no_laborable", entrada: null, salida: null, horario: horario.nombre };
  return { tipo: "laborable", entrada: d.entrada, salida: d.salida, horario: horario.nombre };
}

/**
 * Rotación de sábados: el grupo 0 descansa el primer sábado, el grupo 1 el siguiente, y así alternando.
 * @returns [{ grupo, fecha }]
 */
export function generarRotacion({ primerSabado, hasta, numGrupos = 2 }) {
  if (diaSemana(primerSabado) !== 6) throw new Error("La fecha inicial debe ser sábado");
  const out = [];
  let i = 0;
  for (let d = new Date(`${primerSabado}T12:00:00Z`); ; d = new Date(d.getTime() + 7 * 86400000), i++) {
    const f = d.toISOString().slice(0, 10);
    if (f > hasta) break;
    out.push({ grupo: i % numGrupos, fecha: f });
    if (i > 200) break;
  }
  return out;
}