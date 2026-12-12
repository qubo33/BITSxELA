/**
 * Estado global de la app: sesión, ajustes, registros semanales, diario
 * y visitas nuevas. Se guarda en el dispositivo con AsyncStorage
 * (en el navegador usa localStorage).
 *
 * DEMO: el inicio de sesión se comprueba contra CUENTAS_DEMO, sin servidor.
 * Una app real necesitaría un servidor con autenticación del hospital,
 * datos cifrados y cumplir el RGPD.
 */

import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';

import { ACENTO_POR_DEFECTO, CUENTAS_DEMO, RECORDATORIO } from '../config/personalizar';
import { buscarPaciente, registrosSemilla } from './demo';
import { programarRecordatorio } from '../utilidades/notificaciones';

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

export function AppProvider({ children }) {
  const [cargando, setCargando] = useState(true);
  const [sesion, setSesion] = useState(null);
  const [ajustes, setAjustes] = useState(AJUSTES_INICIALES);
  const [registros, setRegistros] = useState([]);   // cuestionarios semanales del paciente
  const [diario, setDiario] = useState([]);
  const [visitas, setVisitas] = useState({});       // visitas nuevas del profesional, por paciente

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

  // --- Sesión -------------------------------------------------------------

  const iniciarProfesional = useCallback((email, contrasena) => {
    const demo = CUENTAS_DEMO.profesional;
    if (email.trim().toLowerCase() !== demo.email || contrasena !== demo.contrasena) {
      return { ok: false, error: 'Correo o contraseña incorrectos' };
    }
    const nueva = { rol: 'profesional', nombre: demo.nombre, email: demo.email };
    setSesion(nueva);
    guardar(CLAVES.sesion, nueva);
    return { ok: true };
  }, []);

  const iniciarPaciente = useCallback((codigo, pin, subrol) => {
    const demo = CUENTAS_DEMO.paciente;
    const paciente = buscarPaciente(codigo.trim().toUpperCase());
    if (!paciente || codigo.trim().toUpperCase() !== demo.codigo || pin !== demo.pin) {
      return { ok: false, error: 'Código de paciente o PIN incorrectos' };
    }
    const nueva = { rol: 'paciente', subrol, pacienteId: paciente.id, nombre: paciente.nombre };
    setSesion(nueva);
    guardar(CLAVES.sesion, nueva);

    // Primera vez: registros de ejemplo para que la app no esté vacía
    setRegistros((actuales) => {
      if (actuales.length) return actuales;
      const semilla = registrosSemilla();
      guardar(CLAVES.registros, semilla);
      return semilla;
    });
    programarRecordatorio({
      dia: ajustes.recordatorioDia, hora: RECORDATORIO.hora,
      minuto: RECORDATORIO.minuto, activo: ajustes.recordatorioActivo,
    });
    return { ok: true };
  }, [ajustes.recordatorioDia, ajustes.recordatorioActivo]);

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

  // --- Datos --------------------------------------------------------------

  const anadirRegistro = useCallback(({ respuestas, q5b, peso }) => {
    const registro = {
      id: nuevoId(), fecha: new Date().toISOString(),
      autor: sesion?.subrol ?? 'paciente', respuestas, q5b, peso,
    };
    setRegistros((actuales) => {
      const nuevos = [...actuales, registro];
      guardar(CLAVES.registros, nuevos);
      return nuevos;
    });
    return registro;
  }, [sesion]);

  const anadirDiario = useCallback(({ texto, sintomas, animo }) => {
    const entrada = {
      id: nuevoId(), fecha: new Date().toISOString(),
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

  const anadirVisita = useCallback((pacienteId, visita) => {
    setVisitas((actuales) => {
      const nuevas = { ...actuales, [pacienteId]: [...(actuales[pacienteId] ?? []), { id: nuevoId(), ...visita }] };
      guardar(CLAVES.visitas, nuevas);
      return nuevas;
    });
  }, []);

  /** Borra todos los datos guardados en este dispositivo (útil para la demo). */
  const borrarTodo = useCallback(async () => {
    await AsyncStorage.multiRemove(Object.values(CLAVES));
    setSesion(null);
    setAjustes(AJUSTES_INICIALES);
    setRegistros([]);
    setDiario([]);
    setVisitas({});
  }, []);

  const valor = useMemo(() => ({
    cargando, sesion, ajustes, registros, diario, visitas,
    iniciarProfesional, iniciarPaciente, cerrarSesion, cambiarAjustes,
    anadirRegistro, anadirDiario, borrarDiario, anadirVisita, borrarTodo,
  }), [cargando, sesion, ajustes, registros, diario, visitas, iniciarProfesional,
    iniciarPaciente, cerrarSesion, cambiarAjustes, anadirRegistro, anadirDiario,
    borrarDiario, anadirVisita, borrarTodo]);

  return <AppContext.Provider value={valor}>{children}</AppContext.Provider>;
}

export function useApp() {
  const contexto = useContext(AppContext);
  if (!contexto) throw new Error('useApp debe usarse dentro de <AppProvider>');
  return contexto;
}
