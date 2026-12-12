/**
 * Aplica los modelos de la ELA: riesgo de necesitar sonda (gastrostomía) y
 * ventilación no invasiva (VNI) en los próximos meses. Todo se calcula en el
 * dispositivo: no se envía nada a ningún servidor.
 *
 *  - SONDA: modelo de regresión logística ORDINAL de Noah (modelo_q3.json).
 *    Predice el nivel de la pregunta 3 (tragar) en la próxima visita; el
 *    riesgo de sonda es P(Q3 <= umbral_sonda) dentro de X días.
 *    Si MODELO.usarModeloQ3 es false, se usa la logística de coeficientes.json.
 *  - VNI: regresión logística de coeficientes.json.
 *
 * Las variables se calculan igual que en los programas de estadística:
 * si allí cambia una fórmula, hay que cambiarla también aquí.
 */

import COEF from './coeficientes.json';
import MODELO_Q3 from './modelo_q3.json';
import { subescalas } from './alsfrs';
import { MODELO } from '../config/personalizar';

const DIAS_POR_MES = 30.44;
const logistica01 = (z) => 1 / (1 + Math.exp(-z));

// ---------------------------------------------------------------------------
// 1. Modelo ordinal de la pregunta 3 (Noah)
// ---------------------------------------------------------------------------

/**
 * Probabilidad de cada nivel de Q3 en la próxima visita.
 * Misma fórmula que statsmodels (OrderedModel, logit):
 *    xb = suma(coef_i * pista_i)
 *    P(Q3 <= k) = 1 / (1 + e^-(umbral_k - xb))
 *    P(Q3 = k)  = P(Q3 <= k) - P(Q3 <= k-1)
 * pistas: { q3_hoy, dias_en_ensayo, dias_hasta_siguiente, bajada_previa }
 * Devuelve { 0: p, 1: p, ... } o null si falta una pista.
 */
export function probabilidadesQ3(pistas, modelo = MODELO_Q3) {
  let xb = 0;
  for (const nombre of modelo.pistas) {
    const valor = pistas[nombre];
    if (valor === undefined || valor === null || Number.isNaN(valor)) return null;
    xb += modelo.coeficientes[nombre] * valor;
  }
  const acumuladas = [0, ...modelo.umbrales.map((u) => logistica01(u - xb)), 1];
  const resultado = {};
  modelo.categorias.forEach((categoria, i) => {
    resultado[categoria] = acumuladas[i + 1] - acumuladas[i];
  });
  return resultado;
}

/** P(Q3 <= umbral de sonda) a partir de las probabilidades de cada nivel. */
export function probabilidadSondaQ3(probabilidades, modelo = MODELO_Q3) {
  if (!probabilidades) return null;
  return modelo.categorias
    .filter((c) => c <= modelo.umbral_sonda)
    .reduce((suma, c) => suma + probabilidades[c], 0);
}

/**
 * Pistas del modelo de Noah para una visita.
 * - q3_hoy: pregunta 3 de esta visita
 * - dias_en_ensayo: días desde la primera visita de seguimiento
 *   (en PRO-ACT, días desde la entrada en el ensayo)
 * - dias_hasta_siguiente: horizonte de la predicción, en días
 * - bajada_previa: puntos que bajó Q3 desde la visita anterior (0 si no hay)
 */
export function pistasQ3(visita, anterior, horizonteDias) {
  const q3 = visita.respuestas?.q3;
  const diasSeguimiento = visita.diasSeguimiento ?? (visita.mes ?? 0) * DIAS_POR_MES;
  const q3Anterior = anterior?.respuestas?.q3 ?? q3;
  return {
    q3_hoy: q3,
    dias_en_ensayo: diasSeguimiento,
    dias_hasta_siguiente: Math.min(horizonteDias, MODELO_Q3.dias_maximos ?? 365),
    bajada_previa: q3Anterior - q3,
  };
}

/** Riesgo de sonda (0-1) dentro de horizonteDias con el modelo de Noah. */
export function riesgoSondaQ3(visita, anterior, horizonteDias = MODELO.horizonteMeses * DIAS_POR_MES) {
  return probabilidadSondaQ3(probabilidadesQ3(pistasQ3(visita, anterior, horizonteDias)));
}

/** Curva para la ficha: [{ dias, riesgo }] en los horizontes de MODELO.horizontesCurvaDias. */
export function curvaSonda(visita, anterior) {
  return MODELO.horizontesCurvaDias.map((dias) => ({ dias, riesgo: riesgoSondaQ3(visita, anterior, dias) }));
}

/**
 * Comprueba que la app calcula lo mismo que Python con el ejemplo guardado
 * en modelo_q3.json. Devuelve la diferencia máxima entre probabilidades.
 */
export function comprobarModeloQ3(modelo = MODELO_Q3) {
  const ejemplo = modelo.ejemplo_prueba;
  if (!ejemplo) return null;
  const app = probabilidadesQ3(ejemplo.pistas, modelo);
  if (!app) return null;
  const diferencias = modelo.categorias.map((c) => Math.abs(app[c] - ejemplo.probabilidades[String(c)]));
  return { diferenciaMaxima: Math.max(...diferencias), app, python: ejemplo.probabilidades };
}

// ---------------------------------------------------------------------------
// 2. Regresión logística (VNI, y sonda si no se usa el modelo de Noah)
// ---------------------------------------------------------------------------

/**
 * Variables de la regresión logística para una visita.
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
  return logistica01(lp);
}

// ---------------------------------------------------------------------------
// 3. Evaluación de una visita
// ---------------------------------------------------------------------------

/** ¿Ya tiene el evento en esta visita? (mismas definiciones que el plan) */
export function yaTiene(visita) {
  const r = visita.respuestas;
  return {
    sonda: r.q3 <= (MODELO_Q3.umbral_sonda ?? 1) || visita.q5b === 1,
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

/**
 * Evalúa una visita: riesgos, nivel y mensaje.
 * anterior: la visita o cuestionario anterior (para la bajada de Q3), o null.
 */
export function evaluarVisita(visita, paciente, pesoInicial, anterior = null) {
  const v = calcularVariables(visita, paciente, pesoInicial);
  const tiene = yaTiene(visita);

  let sonda = null;
  if (!tiene.sonda) {
    sonda = MODELO.usarModeloQ3 ? riesgoSondaQ3(visita, anterior) : logistica(COEF.sonda, v);
  }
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
export const INFO_MODELO_Q3 = MODELO_Q3;
