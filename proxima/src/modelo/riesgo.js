/**
 * Aplica el modelo de la ELA: riesgo de necesitar sonda (gastrostomía) y
 * ventilación no invasiva (VNI) en los próximos 6 meses.
 *
 * Es una regresión logística:  riesgo = 1 / (1 + e^-(b0 + b1·x1 + b2·x2 + ...))
 * Los coeficientes vienen de coeficientes.json. Todo se calcula en el
 * dispositivo: no se envía nada a ningún servidor.
 *
 * Las variables se calculan igual que en el programa de estadística:
 * si allí cambia una fórmula, hay que cambiarla también aquí.
 */

import COEF from './coeficientes.json';
import { subescalas } from './alsfrs';
import { MODELO } from '../config/personalizar';

/**
 * Variables del modelo para una visita.
 * visita:   { mes, respuestas: {q1..q12}, peso, fvc }
 * paciente: { edad, inicioBulbar (0/1), mesesPrevios }
 * pesoInicial: peso de la primera visita
 */
export function calcularVariables(visita, paciente, pesoInicial) {
  const r = visita.respuestas;
  const s = subescalas(r);
  const meses = Math.max(paciente.mesesPrevios + visita.mes, 1);
  const peso = visita.peso ?? pesoInicial;

  return {
    bulbar: s.bulbar,
    respiratorio: s.respiratorio,
    total: s.total,
    bulbar_sin_q3: r.q1 + r.q2,         // la q3 define el evento sonda: no se usa
    resp_sin_q12: r.q10 + r.q11,        // la q12 define el evento VNI: no se usa
    pct_peso_perdido: pesoInicial ? (100 * (pesoInicial - peso)) / pesoInicial : 0,
    velocidad_total: (48 - s.total) / meses,
    velocidad_bulbar: (12 - s.bulbar) / meses,
    velocidad_resp: (12 - s.respiratorio) / meses,
    fvc_pct: visita.fvc,
    edad: paciente.edad,
    inicio_bulbar: paciente.inicioBulbar,
    mes_landmark: visita.mes,
  };
}

function logistica(modelo, variables) {
  let lp = modelo.intercepto;
  for (const [nombre, b] of Object.entries(modelo.coeficientes)) {
    const x = variables[nombre];
    if (x === undefined || x === null || Number.isNaN(x)) return null; // falta un dato
    lp += b * x;
  }
  return 1 / (1 + Math.exp(-lp));
}

/** ¿Ya tiene el evento en esta visita? (mismas definiciones que el plan) */
export function yaTiene(visita) {
  const r = visita.respuestas;
  return {
    sonda: r.q3 <= 1 || visita.q5b === 1,
    vni: r.q12 <= 3,
  };
}

/** Nivel del semáforo para un riesgo (0-1). */
export function nivel(riesgo) {
  if (riesgo === null || riesgo === undefined) return 'sinDatos';
  if (riesgo >= MODELO.riesgoAlto) return 'actuar';
  if (riesgo >= MODELO.riesgoBajo) return 'vigilar';
  return 'bajo';
}

/** Mensaje para el profesional, como en la "tabla de Juan". */
export function mensaje(sonda, vni, tiene = {}) {
  if (tiene.sonda && tiene.vni) return 'Ya tiene sonda y VNI';
  if (tiene.sonda) return 'Ya tiene sonda: vigilar la respiración';
  if (tiene.vni) return 'Ya tiene VNI: vigilar la nutrición';
  if (sonda === null || vni === null) return 'Faltan datos para calcular el riesgo';
  if (Math.max(sonda, vni) < MODELO.riesgoBajo) return 'Sin riesgo a corto plazo';
  if (vni - sonda >= MODELO.diferenciaMinima)
    return 'Lo más probable es que primero falle la respiración: valorar adelantar la sonda';
  if (sonda - vni >= MODELO.diferenciaMinima)
    return 'Lo más probable es que primero falle la comida: buen momento para hablar de la sonda';
  return 'Riesgo parecido de los dos: vigilar deglución y respiración';
}

/** Evalúa una visita: riesgos, nivel y mensaje. */
export function evaluarVisita(visita, paciente, pesoInicial) {
  const v = calcularVariables(visita, paciente, pesoInicial);
  const tiene = yaTiene(visita);
  const sonda = tiene.sonda ? null : logistica(COEF.sonda, v);
  const vni = tiene.vni ? null : logistica(COEF.vni, v);
  const peor = Math.max(sonda ?? 0, vni ?? 0);
  return {
    variables: v,
    tiene,
    sonda,
    vni,
    nivel: nivel(tiene.sonda && tiene.vni ? null : peor),
    mensaje: mensaje(sonda, vni, tiene),
  };
}

export const INFO_MODELO = COEF;
