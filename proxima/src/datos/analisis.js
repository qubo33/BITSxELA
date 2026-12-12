/**
 * Conexión con el programa estadístico (servidor de Python).
 *
 *   prepararEntrada()  -> convierte los datos de la app al formato acordado
 *   analizar()         -> los envía al servidor y devuelve el resultado
 *   exportar()         -> descarga (web) o comparte (móvil) el JSON de entrada
 *
 * Formato acordado (está también en el README):
 *   ENTRADA: { version, paciente: {...}, registros: [...] }
 *   SALIDA:  { version, paciente_id, generado, version_modelo,
 *              riesgo: { sonda, vni, nivel, mensaje, ya_sonda, ya_vni },
 *              resumen: [texto], graficas: [{ titulo, unidad, y_min, y_max, umbral,
 *                                             series: [{ nombre, puntos: [{ x, y, etiqueta }] }] }] }
 */

import { Platform, Share } from 'react-native';

import { SERVIDOR } from '../config/personalizar';
import EJEMPLO from './ejemploAnalisis.json';
import { urlServidor } from './servidorApi';

export const VERSION_FORMATO = 1;

const valor = (x) => (x === undefined || x === null || Number.isNaN(x) ? null : x);

/** Pasa un registro de la app (consulta o casa) al formato acordado. */
function convertirRegistro(r, origen) {
  const respuestas = {};
  for (let i = 1; i <= 12; i++) respuestas[`q${i}`] = valor(r.respuestas?.[`q${i}`]);
  return {
    fecha: r.fecha ? r.fecha.slice(0, 10) : null,   // AAAA-MM-DD
    mes: valor(r.mes),                               // mes de seguimiento (consultas)
    origen,                                          // 'consulta' | 'casa'
    autor: origen === 'consulta' ? 'profesional' : (r.autor ?? 'paciente'),
    ...respuestas,
    q5b: r.q5b ?? 0,
    peso_kg: valor(r.peso),
    fvc_pct: valor(r.fvc),
  };
}

/** Datos de entrada para el servidor: paciente + todos sus registros. */
export function prepararEntrada(paciente, visitasConsulta = [], registrosCasa = []) {
  return {
    version: VERSION_FORMATO,
    paciente: {
      paciente_id: paciente.id,
      edad: paciente.edad,
      inicio_bulbar: paciente.inicioBulbar,
      meses_previos: paciente.mesesPrevios,
    },
    registros: [
      ...visitasConsulta.map((v) => convertirRegistro(v, 'consulta')),
      ...registrosCasa.map((r) => convertirRegistro(r, 'casa')),
    ],
  };
}

function comprobarSalida(datos) {
  if (!datos || !Array.isArray(datos.graficas)) {
    throw new Error('El servidor ha respondido, pero el formato no es el acordado (faltan las gráficas).');
  }
  return datos;
}

/** Envía los datos al servidor y devuelve el resultado (o el ejemplo). */
export async function analizar(entrada) {
  if (SERVIDOR.usarEjemplo) {
    await new Promise((listo) => setTimeout(listo, 600)); // simula que tarda un poco
    return {
      ...EJEMPLO,
      paciente_id: entrada.paciente.paciente_id,
      generado: new Date().toISOString(),
      esEjemplo: true,
    };
  }

  const control = new AbortController();
  const temporizador = setTimeout(() => control.abort(), SERVIDOR.tiempoMaximoMs);
  try {
    const respuesta = await fetch(`${urlServidor()}${SERVIDOR.ruta}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(entrada),
      signal: control.signal,
    });
    if (!respuesta.ok) {
      throw new Error(`El servidor ha devuelto un error (${respuesta.status}).`);
    }
    return comprobarSalida(await respuesta.json());
  } catch (error) {
    if (error.name === 'AbortError') {
      throw new Error('El servidor tarda demasiado en responder.');
    }
    if (error instanceof TypeError) {
      throw new Error('No se puede conectar con el servidor. ¿Está encendido? ¿Estáis en la misma red?');
    }
    throw error;
  } finally {
    clearTimeout(temporizador);
  }
}

/** Exporta el JSON de entrada: lo descarga en la web, lo comparte en el móvil. */
export async function exportar(entrada) {
  const texto = JSON.stringify(entrada, null, 2);
  const nombre = `${entrada.paciente.paciente_id}_${new Date().toISOString().slice(0, 10)}.json`;

  if (Platform.OS === 'web') {
    const archivo = new Blob([texto], { type: 'application/json' });
    const enlace = document.createElement('a');
    enlace.href = URL.createObjectURL(archivo);
    enlace.download = nombre;
    enlace.click();
    URL.revokeObjectURL(enlace.href);
    return;
  }
  await Share.share({ title: nombre, message: texto });
}
