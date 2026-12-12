/**
 * Conexión con el servidor de Python: pacientes de prueba (beta) compartidos
 * entre dispositivos y sus cuestionarios.
 *
 * La dirección del servidor se calcula sola (SERVIDOR.url = 'auto'):
 *   - Navegador: el mismo ordenador desde el que se abre la web.
 *   - Móvil o simulador: el ordenador donde corre "npx expo start".
 */

import Constants from 'expo-constants';
import { Platform } from 'react-native';

import { SERVIDOR } from '../config/personalizar';

export function urlServidor() {
  if (SERVIDOR.url && SERVIDOR.url !== 'auto') return SERVIDOR.url;

  if (Platform.OS === 'web' && typeof window !== 'undefined') {
    return `http://${window.location.hostname}:${SERVIDOR.puerto}`;
  }
  // En Expo Go / simulador, hostUri es "IP-del-ordenador:8081"
  const host = (Constants.expoConfig?.hostUri ?? '').split(':')[0];
  if (host && !host.includes('exp.direct') && !host.includes('ngrok')) {
    return `http://${host}:${SERVIDOR.puerto}`;
  }
  return `http://localhost:${SERVIDOR.puerto}`;
}

/** Petición al servidor con tiempo máximo y mensajes de error claros. */
export async function pedir(ruta, { metodo = 'GET', datos } = {}) {
  const control = new AbortController();
  const temporizador = setTimeout(() => control.abort(), SERVIDOR.tiempoMaximoMs);
  try {
    const respuesta = await fetch(`${urlServidor()}${ruta}`, {
      method: metodo,
      headers: datos ? { 'Content-Type': 'application/json' } : undefined,
      body: datos ? JSON.stringify(datos) : undefined,
      signal: control.signal,
    });
    const cuerpo = await respuesta.json().catch(() => null);
    if (!respuesta.ok) {
      throw new Error(cuerpo?.detail ?? `El servidor ha devuelto un error (${respuesta.status}).`);
    }
    return cuerpo;
  } catch (error) {
    if (error.name === 'AbortError') throw new Error('El servidor tarda demasiado en responder.');
    if (error instanceof TypeError) {
      throw new Error('No se puede conectar con el servidor. ¿Está encendido? ¿Estáis en la misma red?');
    }
    throw error;
  } finally {
    clearTimeout(temporizador);
  }
}

export const listarPacientes = () => pedir('/pacientes');
export const crearPaciente = (datos) => pedir('/pacientes', { metodo: 'POST', datos });
export const borrarPaciente = (id) => pedir(`/pacientes/${id}`, { metodo: 'DELETE' });
export const loginPaciente = (codigo, pin) => pedir('/login-paciente', { metodo: 'POST', datos: { codigo, pin } });
export const enviarRegistro = (id, registro) => pedir(`/pacientes/${id}/registros`, { metodo: 'POST', datos: registro });

/** Paciente del servidor -> formato de la app (como los de demo.js). */
export function aPacienteApp(p) {
  return {
    id: p.id,
    pin: p.pin,
    creado: p.creado,
    nombre: p.nombre,
    edad: p.edad,
    sexo: p.sexo,
    inicioBulbar: p.inicioBulbar ? 1 : 0,
    mesesPrevios: p.mesesPrevios ?? 0,
    pesoInicial: p.pesoInicial,
    fvcInicial: p.fvcInicial,
    visitas: [],
    beta: true,
  };
}
