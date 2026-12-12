/**
 * Estado global de la app: sesión, ajustes, cuestionarios, diario, visitas
 * y pacientes de prueba (beta).
 *
 * - Los datos del dispositivo se guardan con AsyncStorage (en la web, localStorage).
 * - Los pacientes beta (BETA-xxx) y sus cuestionarios se guardan en el servidor de
 *   Python, para que el médico y el paciente puedan usar dispositivos distintos.
 *
 * DEMO: no hay autenticación real ni cifrado. No usar con pacientes reales.
 */

import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';

import { ACENTO_POR_DEFECTO, CUENTAS_DEMO, RECORDATORIO, SERVIDOR } from '../config/personalizar';
import { programarRecordatorio } from '../utilidades/notificaciones';
import { PACIENTES, registrosSemilla } from './demo';
import * as api from './servidorApi';

const CLAVES = {
  sesion: 'proxima:sesion',
  ajustes: 'proxima:ajustes',
  registros: 'proxima:registros',
  diario: 'proxima:diario',
  visitas: 'proxima:visitas',
};

export const AJUSTES_INICIALES = {
  modo: 'sistema',              // 'sistema' | 'claro' | 'oscuro'
  acento: ACENTO_POR_DEFECTO,
  nombreVisible: '',
  recordatorioDia: RECORDATORIO.diaPorDefecto,
  recordatorioActivo: true,
};

const CODIGO_DEMO = CUENTAS_DEMO.paciente.codigo;
const AppContext = createContext(null);

async function leer(clave, porDefecto) {
  try {
    const texto = await AsyncStorage.getItem(clave);
    return texto ? JSON.parse(texto) : porDefecto;
  } catch {
    return porDefecto;
  }
}

function guardar(clave, valor) {
  AsyncStorage.setItem(clave, JSON.stringify(valor)).catch(() => {});
}

const nuevoId = () => `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;

/** ¿Este registro (cuestionario o diario) es de ese paciente? Los antiguos, sin pacienteId, son del demo. */
const esDe = (pacienteId) => (r) => (r.pacienteId ?? CODIGO_DEMO) === pacienteId;

export function AppProvider({ children }) {
  const [cargando, setCargando] = useState(true);
  const [sesion, setSesion] = useState(null);
  const [ajustes, setAjustes] = useState(AJUSTES_INICIALES);
  const [todosLosRegistros, setRegistros] = useState([]);  // cuestionarios guardados en este dispositivo
  const [todoElDiario, setDiario] = useState([]);
  const [visitas, setVisitas] = useState({});               // visitas nuevas del profesional, por paciente

  // Pacientes beta del servidor (vista del médico)
  const [pacientesBeta, setPacientesBeta] = useState([]);
  const [registrosBeta, setRegistrosBeta] = useState({});
  const [estadoServidor, setEstadoServidor] = useState({ ok: null, mensaje: '', actualizado: null });

  useEffect(() => {
    (async () => {
      setSesion(await leer(CLAVES.sesion, null));
      setAjustes({ ...AJUSTES_INICIALES, ...(await leer(CLAVES.ajustes, {})) });
      setRegistros(await leer(CLAVES.registros, []));
      setDiario(await leer(CLAVES.diario, []));
      setVisitas(await leer(CLAVES.visitas, {}));
      setCargando(false);
    })();
  }, []);

  const actualizarRegistros = useCallback((cambio) => {
    setRegistros((actuales) => {
      const nuevos = cambio(actuales);
      guardar(CLAVES.registros, nuevos);
      return nuevos;
    });
  }, []);

  const iniciarSesion = useCallback((nueva) => {
    setSesion(nueva);
    guardar(CLAVES.sesion, nueva);
  }, []);

  // --- Sesión -------------------------------------------------------------

  const iniciarProfesional = useCallback((email, contrasena) => {
    const demo = CUENTAS_DEMO.profesional;
    if (email.trim().toLowerCase() !== demo.email || contrasena !== demo.contrasena) {
      return { ok: false, error: 'Correo o contraseña incorrectos' };
    }
    iniciarSesion({ rol: 'profesional', nombre: demo.nombre, email: demo.email });
    return { ok: true };
  }, [iniciarSesion]);

  /** Paciente o cuidador. El de demo entra sin servidor; los BETA-xxx, con el servidor. */
  const iniciarPaciente = useCallback(async (codigo, pin, subrol) => {
    const codigoLimpio = codigo.trim().toUpperCase();
    const recordatorio = () => programarRecordatorio({
      dia: ajustes.recordatorioDia, hora: RECORDATORIO.hora,
      minuto: RECORDATORIO.minuto, activo: ajustes.recordatorioActivo,
    });

    if (codigoLimpio === CODIGO_DEMO) {
      if (pin !== CUENTAS_DEMO.paciente.pin) return { ok: false, error: 'Código de paciente o PIN incorrectos' };
      const paciente = PACIENTES.find((p) => p.id === CODIGO_DEMO);
      iniciarSesion({ rol: 'paciente', subrol, pacienteId: paciente.id, nombre: paciente.nombre });
      // Primera vez: cuestionarios de ejemplo para que no empiece vacío
      actualizarRegistros((actuales) => (actuales.some(esDe(CODIGO_DEMO)) ? actuales : [...actuales, ...registrosSemilla()]));
      recordatorio();
      return { ok: true };
    }

    if (!SERVIDOR.compartirPacientes) return { ok: false, error: 'Código de paciente o PIN incorrectos' };
    try {
      const p = await api.loginPaciente(codigoLimpio, pin);
      iniciarSesion({
        rol: 'paciente', subrol, pacienteId: p.id, nombre: p.nombre,
        remoto: true, pesoInicial: p.pesoInicial ?? null,
      });
      recordatorio();
      return { ok: true };
    } catch (error) {
      return { ok: false, error: error.message };
    }
  }, [ajustes.recordatorioDia, ajustes.recordatorioActivo, iniciarSesion, actualizarRegistros]);

  const cerrarSesion = useCallback(() => {
    setSesion(null);
    AsyncStorage.removeItem(CLAVES.sesion).catch(() => {});
  }, []);

  // --- Ajustes ------------------------------------------------------------

  const cambiarAjustes = useCallback((cambios) => {
    setAjustes((actuales) => {
      const nuevos = { ...actuales, ...cambios };
      guardar(CLAVES.ajustes, nuevos);
      if (('recordatorioDia' in cambios || 'recordatorioActivo' in cambios) && sesion?.rol === 'paciente') {
        programarRecordatorio({
          dia: nuevos.recordatorioDia, hora: RECORDATORIO.hora,
          minuto: RECORDATORIO.minuto, activo: nuevos.recordatorioActivo,
        });
      }
      return nuevos;
    });
  }, [sesion]);

  // --- Cuestionarios del paciente ------------------------------------------

  /** Guarda el cuestionario en el dispositivo y, si es un paciente beta, lo envía al servidor. */
  const anadirRegistro = useCallback(async ({ respuestas, q5b, peso }) => {
    const registro = {
      id: nuevoId(), fecha: new Date().toISOString(), pacienteId: sesion?.pacienteId,
      autor: sesion?.subrol ?? 'paciente', respuestas, q5b, peso,
      enviado: !sesion?.remoto,
    };
    actualizarRegistros((actuales) => [...actuales, registro]);

    if (!sesion?.remoto) return { registro, enviado: true };
    try {
      await api.enviarRegistro(sesion.pacienteId, registro);
      actualizarRegistros((actuales) => actuales.map((r) => (r.id === registro.id ? { ...r, enviado: true } : r)));
      return { registro, enviado: true };
    } catch (error) {
      return { registro, enviado: false, error: error.message };
    }
  }, [sesion, actualizarRegistros]);

  /** Vuelve a enviar los cuestionarios que no llegaron al servidor. */
  const reenviarPendientes = useCallback(async () => {
    if (!sesion?.remoto) return 0;
    const pendientes = todosLosRegistros.filter((r) => esDe(sesion.pacienteId)(r) && r.enviado === false);
    let enviados = 0;
    for (const r of pendientes) {
      try {
        await api.enviarRegistro(sesion.pacienteId, r);
        actualizarRegistros((actuales) => actuales.map((x) => (x.id === r.id ? { ...x, enviado: true } : x)));
        enviados++;
      } catch {
        break; // si falla uno, el servidor sigue sin responder
      }
    }
    return enviados;
  }, [sesion, todosLosRegistros, actualizarRegistros]);

  // --- Diario -------------------------------------------------------------

  const anadirDiario = useCallback(({ texto, sintomas, animo }) => {
    const entrada = {
      id: nuevoId(), fecha: new Date().toISOString(), pacienteId: sesion?.pacienteId,
      autor: sesion?.subrol ?? 'paciente', texto, sintomas, animo,
    };
    setDiario((actuales) => {
      const nuevos = [entrada, ...actuales];
      guardar(CLAVES.diario, nuevos);
      return nuevos;
    });
  }, [sesion]);

  const borrarDiario = useCallback((id) => {
    setDiario((actuales) => {
      const nuevos = actuales.filter((e) => e.id !== id);
      guardar(CLAVES.diario, nuevos);
      return nuevos;
    });
  }, []);

  // --- Vista del profesional --------------------------------------------------

  const anadirVisita = useCallback((pacienteId, visita) => {
    setVisitas((actuales) => {
      const nuevas = { ...actuales, [pacienteId]: [...(actuales[pacienteId] ?? []), { id: nuevoId(), ...visita }] };
      guardar(CLAVES.visitas, nuevas);
      return nuevas;
    });
  }, []);

  /** Descarga del servidor los pacientes beta y sus cuestionarios. */
  const cargarPacientesBeta = useCallback(async () => {
    if (!SERVIDOR.compartirPacientes) return;
    try {
      const lista = await api.listarPacientes();
      setPacientesBeta(lista.map(api.aPacienteApp));
      setRegistrosBeta(Object.fromEntries(lista.map((p) => [p.id, p.registros ?? []])));
      setEstadoServidor({ ok: true, mensaje: '', actualizado: new Date().toISOString() });
    } catch (error) {
      setEstadoServidor((e) => ({ ...e, ok: false, mensaje: error.message }));
    }
  }, []);

  const crearPacienteBeta = useCallback(async (datos) => {
    const paciente = api.aPacienteApp(await api.crearPaciente(datos));
    await cargarPacientesBeta();
    return paciente;
  }, [cargarPacientesBeta]);

  const borrarPacienteBeta = useCallback(async (id) => {
    await api.borrarPaciente(id);
    await cargarPacientesBeta();
  }, [cargarPacientesBeta]);

  const todosLosPacientes = useMemo(() => [...PACIENTES, ...pacientesBeta], [pacientesBeta]);

  const buscarPaciente = useCallback((id) => todosLosPacientes.find((p) => p.id === id), [todosLosPacientes]);

  /** Cuestionarios de casa de un paciente: los beta vienen del servidor; el demo, del dispositivo. */
  const registrosDePaciente = useCallback((id) => {
    if (registrosBeta[id]) return registrosBeta[id];
    return todosLosRegistros.filter(esDe(id));
  }, [registrosBeta, todosLosRegistros]);

  // --- Borrar todo ------------------------------------------------------------

  /** Borra todos los datos guardados en este dispositivo (útil para la demo). */
  const borrarTodo = useCallback(async () => {
    await AsyncStorage.multiRemove(Object.values(CLAVES));
    setSesion(null);
    setAjustes(AJUSTES_INICIALES);
    setRegistros([]);
    setDiario([]);
    setVisitas({});
  }, []);

  // El paciente/cuidador solo ve lo suyo
  const esPaciente = sesion?.rol === 'paciente';
  const registros = useMemo(
    () => (esPaciente ? todosLosRegistros.filter(esDe(sesion.pacienteId)) : todosLosRegistros),
    [esPaciente, sesion, todosLosRegistros],
  );
  const diario = useMemo(
    () => (esPaciente ? todoElDiario.filter(esDe(sesion.pacienteId)) : todoElDiario),
    [esPaciente, sesion, todoElDiario],
  );

  const valor = useMemo(() => ({
    cargando, sesion, ajustes, registros, todosLosRegistros, diario, visitas,
    pacientesBeta, estadoServidor, todosLosPacientes,
    iniciarProfesional, iniciarPaciente, cerrarSesion, cambiarAjustes,
    anadirRegistro, reenviarPendientes, anadirDiario, borrarDiario, anadirVisita,
    cargarPacientesBeta, crearPacienteBeta, borrarPacienteBeta, buscarPaciente, registrosDePaciente,
    borrarTodo,
  }), [cargando, sesion, ajustes, registros, todosLosRegistros, diario, visitas,
    pacientesBeta, estadoServidor, todosLosPacientes,
    iniciarProfesional, iniciarPaciente, cerrarSesion, cambiarAjustes,
    anadirRegistro, reenviarPendientes, anadirDiario, borrarDiario, anadirVisita,
    cargarPacientesBeta, crearPacienteBeta, borrarPacienteBeta, buscarPaciente, registrosDePaciente,
    borrarTodo]);

  return <AppContext.Provider value={valor}>{children}</AppContext.Provider>;
}

export function useApp() {
  const contexto = useContext(AppContext);
  if (!contexto) throw new Error('useApp debe usarse dentro de <AppProvider>');
  return contexto;
}
