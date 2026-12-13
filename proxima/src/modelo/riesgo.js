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
 * TODOS los factores que la app sabe calcular para el modelo de Noah.
 * El modelo usa solo los que aparecen en "pistas" de modelo_q3.json.
 *
 * >>> AÑADIR AQUÍ LOS FACTORES NUEVOS <<<
 * Cada factor: el MISMO nombre que en NOMBRES_PISTAS del script de Python
 * y la MISMA fórmula que en su función pistas().
 *
 * Datos disponibles:
 *   visita    -> la visita de hoy: respuestas (q1..q12), peso, fvc, mes, diasSeguimiento
 *   anterior  -> la visita o cuestionario anterior (o null)
 *   primera   -> la primera visita del paciente (o null)
 *   paciente  -> edad, inicioBulbar, mesesPrevios, pesoInicial, fvcInicial
 *   horizonteDias -> días hasta la predicción
 */
function calcularFactores({ visita, anterior, primera, paciente, horizonteDias }) {
  const r = visita.respuestas ?? {};
  const q3 = r.q3;
  const diasHoy = diasDeSeguimiento(visita);
  const diasPrimera = primera ? diasDeSeguimiento(primera) : diasHoy;
  const q3Primera = primera?.respuestas?.q3 ?? q3;
  const q3Anterior = anterior?.respuestas?.q3 ?? q3;
  const mesesDesdePrimera = (diasHoy - diasPrimera) / DIAS_POR_MES;

  return {
    // --- Pistas del modelo de Noah (modelo_presentacion.py) ---
    q3_hoy: q3,
    dias_en_ensayo: diasHoy,                         // días desde la primera visita de seguimiento
    dias_hasta_siguiente: Math.min(horizonteDias, MODELO_Q3.dias_maximos ?? 365),
    bajada_previa: q3Anterior - q3,                  // puntos que bajó Q3 desde la visita anterior
    velocidad: mesesDesdePrimera > 0 ? (q3Primera - q3) / mesesDesdePrimera : 0, // puntos de Q3 perdidos al mes
    q1_hoy: r.q1,                                    // habla
    q2_hoy: r.q2,                                    // saliva

    // --- Otros factores ya preparados, por si el modelo los usa más adelante ---
    edad: paciente?.edad,
    inicio_bulbar: paciente?.inicioBulbar,
    meses_desde_sintomas: (paciente?.mesesPrevios ?? 0) + diasHoy / DIAS_POR_MES,
    peso_hoy: visita.peso,
    fvc_hoy: visita.fvc,
    q10_hoy: r.q10, q11_hoy: r.q11, q12_hoy: r.q12,
  };
}

function diasDeSeguimiento(visita) {
  return visita.diasSeguimiento ?? (visita.mes ?? 0) * DIAS_POR_MES;
}

/** Pistas del modelo de Noah para una visita (solo las que el modelo usa). */
export function pistasQ3(contexto) {
  const factores = calcularFactores(contexto);
  const pistas = {};
  for (const nombre of MODELO_Q3.pistas) {
    if (!(nombre in factores)) {
      console.warn(`El modelo usa la pista "${nombre}", pero la app no sabe calcularla. Añádela en calcularFactores (src/modelo/riesgo.js).`);
    }
    pistas[nombre] = factores[nombre];
  }
  return pistas;
}

/** Deglución esperada: media de los niveles de Q3 ponderada por su probabilidad. */
export function q3Esperado(probabilidades) {
  if (!probabilidades) return null;
  return Object.entries(probabilidades).reduce((suma, [nivel, p]) => suma + Number(nivel) * p, 0);
}

/** Riesgo de sonda (0-1) dentro de horizonteDias con el modelo de Noah. */
export function riesgoSondaQ3(contexto, horizonteDias = MODELO.horizonteMeses * DIAS_POR_MES) {
  return probabilidadSondaQ3(probabilidadesQ3(pistasQ3({ ...contexto, horizonteDias })));
}

/**
 * Curva para la ficha, en los horizontes de MODELO.horizontesCurvaDias:
 * [{ dias, riesgo, q3Esperado }]
 */
export function curvaSonda(contexto) {
  return MODELO.horizontesCurvaDias.map((dias) => {
    const probs = probabilidadesQ3(pistasQ3({ ...contexto, horizonteDias: dias }));
    return { dias, riesgo: probabilidadSondaQ3(probs), q3Esperado: q3Esperado(probs) };
  });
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

/**
 * ¿Ya cumple el criterio en esta visita?
 *  - Sonda: Q3 <= umbral_sonda del modelo de Noah (ahora 2: necesita cambiar la
 *    textura) o ya contesta la pregunta 5b (tiene gastrostomía).
 *  - VNI: Q12 <= 3 (usa ventilación).
 */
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
  if (tiene.sonda && tiene.vni) return 'Ya cumple el criterio de sonda y de VNI';
  if (tiene.sonda) return 'Ya cumple el criterio de sonda: hablarlo y vigilar la respiración';
  if (tiene.vni) return 'Ya cumple el criterio de VNI: vigilar la nutrición';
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
 * primera:  la primera visita del paciente (para la velocidad), o null.
 */
export function evaluarVisita(visita, paciente, pesoInicial, anterior = null, primera = null) {
  const v = calcularVariables(visita, paciente, pesoInicial);
  const tiene = yaTiene(visita);

  let sonda = null;
  if (!tiene.sonda) {
    sonda = MODELO.usarModeloQ3
      ? riesgoSondaQ3({ visita, anterior, primera, paciente })
      : logistica(COEF.sonda, v);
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
