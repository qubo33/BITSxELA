/** Utilidades de fechas (sin librerías: semana de lunes a domingo). */

export const DIAS_CORTOS = ['L', 'M', 'X', 'J', 'V', 'S', 'D'];
export const DIAS = ['lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado', 'domingo'];
export const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio',
  'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];

const dos = (n) => String(n).padStart(2, '0');

/** 'YYYY-MM-DD' en hora local. */
export function isoDia(fecha) {
  const d = new Date(fecha);
  return `${d.getFullYear()}-${dos(d.getMonth() + 1)}-${dos(d.getDate())}`;
}

/** Día de la semana: 1 = lunes ... 7 = domingo. */
export function diaSemana(fecha) {
  const d = new Date(fecha).getDay(); // 0 = domingo
  return d === 0 ? 7 : d;
}

/** Lunes 00:00 de la semana de esa fecha. */
export function inicioSemana(fecha) {
  const d = new Date(fecha);
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() - (diaSemana(d) - 1));
  return d;
}

export function sumarDias(fecha, n) {
  const d = new Date(fecha);
  d.setDate(d.getDate() + n);
  return d;
}

export function mismaSemana(a, b) {
  return inicioSemana(a).getTime() === inicioSemana(b).getTime();
}

/** 'lun 14 dic' */
export function fechaCorta(fecha) {
  const d = new Date(fecha);
  return `${DIAS[diaSemana(d) - 1].slice(0, 3)} ${d.getDate()} ${MESES[d.getMonth()].slice(0, 3)}`;
}

/** '14 de diciembre' */
export function fechaLarga(fecha) {
  const d = new Date(fecha);
  return `${d.getDate()} de ${MESES[d.getMonth()]}`;
}

export function hora(fecha) {
  const d = new Date(fecha);
  return `${dos(d.getHours())}:${dos(d.getMinutes())}`;
}
