/**
 * Panel del profesional: lista de pacientes ordenada por riesgo,
 * con el semáforo de sonda y VNI a 6 meses.
 */

import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { View } from 'react-native';

import { colorNivel, pct } from '../../src/componentes/TarjetaRiesgo';
import { Campo, Fila, Pantalla, Pastilla, Seccion, T, Tarjeta } from '../../src/componentes/ui';
import { useApp } from '../../src/datos/AppContext';
import { PACIENTES } from '../../src/datos/demo';
import { historialPaciente, riesgoMaximo } from '../../src/datos/historial';
import { nivel } from '../../src/modelo/riesgo';
import { subescalas } from '../../src/modelo/alsfrs';
import { useTema } from '../../src/tema/useTema';

function Resumen({ numero, texto, color }) {
  return (
    <Tarjeta style={{ flex: 1, gap: 2, padding: 14 }}>
      <T v="titulo" color={color}>{numero}</T>
      <T v="pequeno" suave>{texto}</T>
    </Tarjeta>
  );
}

export default function Panel() {
  const { sesion, ajustes, visitas, registros } = useApp();
  const { c } = useTema();
  const [busqueda, setBusqueda] = useState('');

  const lista = useMemo(() => PACIENTES
    .map((p) => ({ p, h: historialPaciente(p, visitas, registros) }))
    .sort((a, b) => riesgoMaximo(b.h.ultima?.evaluacion) - riesgoMaximo(a.h.ultima?.evaluacion)),
  [visitas, registros]);

  const filtrada = lista.filter(({ p }) =>
    `${p.nombre} ${p.id}`.toLowerCase().includes(busqueda.trim().toLowerCase()));

  const enRojo = lista.filter(({ h }) => h.ultima?.evaluacion.nivel === 'actuar').length;
  const vigilar = lista.filter(({ h }) => h.ultima?.evaluacion.nivel === 'vigilar').length;

  return (
    <Pantalla titulo="Pacientes" subtitulo={ajustes.nombreVisible || sesion.nombre}>
      <View style={{ flexDirection: 'row', gap: 10 }}>
        <Resumen numero={lista.length} texto="En seguimiento" color={c.texto} />
        <Resumen numero={enRojo} texto="Actuar" color={c.semaforo.actuar} />
        <Resumen numero={vigilar} texto="Vigilar" color={c.semaforo.vigilar} />
      </View>

      <Campo placeholder="Buscar por nombre o código" value={busqueda} onChangeText={setBusqueda} />

      <Seccion titulo="Ordenados por riesgo" pie="Datos de demostración. Ningún paciente es real.">
        {filtrada.map(({ p, h }, i) => {
          const e = h.ultima.evaluacion;
          const s = subescalas(h.ultima.respuestas);
          return (
            <Fila
              key={p.id}
              titulo={`${p.nombre} · ${p.id}`}
              detalle={`${p.edad} años · inicio ${p.inicioBulbar ? 'bulbar' : 'espinal'} · ALSFRS-R ${s.total}/48 · mes ${h.ultima.mes}`}
              onPress={() => router.push(`/paciente/${p.id}`)}
              ultimo={i === filtrada.length - 1}
              derecha={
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
              }
            />
          );
        })}
      </Seccion>
    </Pantalla>
  );
}
