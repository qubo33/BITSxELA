/**
 * Panel del profesional: lista de pacientes ordenada por riesgo,
 * con el semáforo de sonda y VNI a 6 meses.
 * Los pacientes de prueba (BETA-xxx) vienen del servidor y la lista se
 * actualiza sola cada pocos segundos mientras la pantalla está abierta.
 */

import { router, useFocusEffect } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { View } from 'react-native';

import { colorNivel, pct } from '../../src/componentes/TarjetaRiesgo';
import { Boton, Campo, Fila, Pantalla, Pastilla, Seccion, T, Tarjeta } from '../../src/componentes/ui';
import { SERVIDOR } from '../../src/config/personalizar';
import { useApp } from '../../src/datos/AppContext';
import { historialPaciente, riesgoMaximo } from '../../src/datos/historial';
import { subescalas } from '../../src/modelo/alsfrs';
import { nivel } from '../../src/modelo/riesgo';
import { useTema } from '../../src/tema/useTema';
import { hora } from '../../src/utilidades/fechas';

function Resumen({ numero, texto, color }) {
  return (
    <Tarjeta style={{ flex: 1, gap: 2, padding: 14 }}>
      <T v="titulo" color={color}>{numero}</T>
      <T v="pequeno" suave>{texto}</T>
    </Tarjeta>
  );
}

export default function Panel() {
  const {
    sesion, ajustes, visitas, todosLosPacientes, registrosDePaciente,
    cargarPacientesBeta, estadoServidor,
  } = useApp();
  const { c } = useTema();
  const [busqueda, setBusqueda] = useState('');

  // Mientras el panel está en pantalla, pide al servidor los pacientes beta cada pocos segundos
  useFocusEffect(useCallback(() => {
    cargarPacientesBeta();
    const temporizador = setInterval(cargarPacientesBeta, SERVIDOR.segundosActualizar * 1000);
    return () => clearInterval(temporizador);
  }, [cargarPacientesBeta]));

  const lista = useMemo(() => todosLosPacientes
    .map((p) => ({ p, h: historialPaciente(p, visitas, registrosDePaciente(p.id)) }))
    .sort((a, b) => riesgoMaximo(b.h.actual) - riesgoMaximo(a.h.actual)),
  [todosLosPacientes, visitas, registrosDePaciente]);

  const filtrada = lista.filter(({ p }) =>
    `${p.nombre} ${p.id}`.toLowerCase().includes(busqueda.trim().toLowerCase()));

  const enRojo = lista.filter(({ h }) => h.actual?.nivel === 'actuar').length;
  const vigilar = lista.filter(({ h }) => h.actual?.nivel === 'vigilar').length;

  const textoServidor = estadoServidor.ok === null
    ? 'Conectando con el servidor…'
    : estadoServidor.ok
      ? `Servidor conectado · actualizado ${hora(estadoServidor.actualizado)}`
      : `Sin conexión con el servidor: ${estadoServidor.mensaje}`;

  return (
    <Pantalla titulo="Pacientes" subtitulo={ajustes.nombreVisible || sesion.nombre}>
      <View style={{ flexDirection: 'row', gap: 10 }}>
        <Resumen numero={lista.length} texto="En seguimiento" color={c.texto} />
        <Resumen numero={enRojo} texto="Actuar" color={c.semaforo.actuar} />
        <Resumen numero={vigilar} texto="Vigilar" color={c.semaforo.vigilar} />
      </View>

      {SERVIDOR.compartirPacientes ? (
        <View style={{ gap: 8 }}>
          <Boton titulo="Nuevo paciente de prueba" icono="person-add" onPress={() => router.push('/nuevo-paciente')} />
          <T v="pequeno" color={estadoServidor.ok === false ? c.peligro : c.textoSuave} centrado>{textoServidor}</T>
        </View>
      ) : null}

      <Campo placeholder="Buscar por nombre o código" value={busqueda} onChangeText={setBusqueda} />

      <Seccion titulo="Ordenados por riesgo" pie="Datos de demostración. Ningún paciente es real.">
        {filtrada.map(({ p, h }, i) => {
          const e = h.actual;
          const respuestas = h.casa[h.casa.length - 1]?.respuestas ?? h.ultima?.respuestas;
          const total = respuestas ? `ALSFRS-R ${subescalas(respuestas).total}/48` : 'sin cuestionarios';
          return (
            <Fila
              key={p.id}
              titulo={`${p.nombre} · ${p.id}`}
              detalle={`${p.edad ?? '?'} años · inicio ${p.inicioBulbar ? 'bulbar' : 'espinal'} · ${total}${p.beta ? ' · prueba' : ''}`}
              onPress={() => router.push(`/paciente/${p.id}`)}
              ultimo={i === filtrada.length - 1}
              derecha={e ? (
                <View style={{ alignItems: 'flex-end', gap: 4 }}>
                  <Pastilla
                    texto={e.tiene.sonda ? 'Sonda: ya' : `Sonda ${pct(e.sonda)}`}
                    color={e.tiene.sonda ? c.textoSuave : colorNivel(c, nivel(e.sonda))}
                  />
                  <Pastilla
                    texto={e.tiene.vni ? 'VNI: ya' : `VNI ${pct(e.vni)}`}
                    color={e.tiene.vni ? c.textoSuave : colorNivel(c, nivel(e.vni))}
                  />
                </View>
              ) : <Pastilla texto="Sin datos" color={c.textoSuave} />}
            />
          );
        })}
      </Seccion>
    </Pantalla>
  );
}
