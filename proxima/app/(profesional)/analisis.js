/**
 * Información del modelo para el profesional: qué predice, coeficientes,
 * métricas de validación, distribución del riesgo y limitaciones.
 * Los datos salen de src/modelo/coeficientes.json.
 */

import { useMemo } from 'react';
import { View } from 'react-native';

import { colorNivel, pct } from '../../src/componentes/TarjetaRiesgo';
import { Fila, Pantalla, Seccion, T, Tarjeta } from '../../src/componentes/ui';
import { MODELO } from '../../src/config/personalizar';
import { useApp } from '../../src/datos/AppContext';
import { PACIENTES } from '../../src/datos/demo';
import { historialPaciente } from '../../src/datos/historial';
import { INFO_MODELO, nivel } from '../../src/modelo/riesgo';
import { useTema } from '../../src/tema/useTema';

const NOMBRES = {
  bulbar_sin_q3: 'Bulbar sin la pregunta 3',
  resp_sin_q12: 'Respiratoria sin la pregunta 12',
  velocidad_bulbar: 'Velocidad bulbar (puntos/mes)',
  velocidad_total: 'Velocidad total (puntos/mes)',
  pct_peso_perdido: '% de peso perdido',
  fvc_pct: 'FVC (% del predicho)',
  edad: 'Edad',
  inicio_bulbar: 'Inicio bulbar',
  mes_landmark: 'Mes de la visita',
};

function Barra({ etiqueta, valor, color }) {
  const { c } = useTema();
  return (
    <View style={{ gap: 4 }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
        <T v="pequeno">{etiqueta}</T>
        <T v="pequeno" style={{ fontWeight: '700' }} color={color}>{pct(valor)}</T>
      </View>
      <View style={{ height: 8, borderRadius: 4, backgroundColor: c.campo, overflow: 'hidden' }}>
        <View style={{ width: `${Math.round((valor ?? 0) * 100)}%`, height: '100%', backgroundColor: color }} />
      </View>
    </View>
  );
}

export default function Analisis() {
  const { visitas, registros } = useApp();
  const { c } = useTema();
  const m = INFO_MODELO.metricas ?? {};

  const ultimas = useMemo(() => PACIENTES.map((p) => ({ p, e: historialPaciente(p, visitas, registros).ultima.evaluacion })), [visitas, registros]);

  const coeficientes = (modelo, titulo) => (
    <Seccion titulo={titulo}>
      <Fila titulo="Intercepto" chevron={false} derecha={<T v="negrita">{modelo.intercepto.toFixed(3)}</T>} />
      {Object.entries(modelo.coeficientes).map(([k, b], i, arr) => (
        <Fila key={k} titulo={NOMBRES[k] ?? k} chevron={false} ultimo={i === arr.length - 1}
          derecha={<T v="negrita" color={b > 0 ? c.semaforo.actuar : c.semaforo.bajo}>{b > 0 ? '+' : ''}{b.toFixed(3)}</T>} />
      ))}
    </Seccion>
  );

  return (
    <Pantalla titulo="Modelo" subtitulo={`Regresión logística por landmarks · horizonte ${MODELO.horizonteMeses} meses`}>
      {INFO_MODELO.esEjemplo ? (
        <Tarjeta style={{ borderWidth: 1.5, borderColor: c.semaforo.vigilar }}>
          <T v="negrita">Coeficientes de ejemplo</T>
          <T v="pequeno" suave>Se sustituirán por los del programa de estadística (src/modelo/coeficientes.json).</T>
        </Tarjeta>
      ) : null}

      <View style={{ flexDirection: 'row', gap: 10 }}>
        <Tarjeta style={{ flex: 1 }}>
          <T v="pequeno" suave>Índice C · sonda</T>
          <T v="titulo">{m.indice_c_sonda?.toFixed(2) ?? '—'}</T>
        </Tarjeta>
        <Tarjeta style={{ flex: 1 }}>
          <T v="pequeno" suave>Índice C · VNI</T>
          <T v="titulo">{m.indice_c_vni?.toFixed(2) ?? '—'}</T>
        </Tarjeta>
      </View>

      <Tarjeta style={{ gap: 14 }}>
        <T v="subtitulo">Riesgo actual por paciente</T>
        {ultimas.map(({ p, e }) => (
          <View key={p.id} style={{ gap: 6 }}>
            <T v="negrita">{p.nombre} · {p.id}</T>
            {e.tiene.sonda ? <T v="pequeno" suave>Sonda: ya la tiene</T> : <Barra etiqueta="Sonda" valor={e.sonda} color={colorNivel(c, nivel(e.sonda))} />}
            {e.tiene.vni ? <T v="pequeno" suave>VNI: ya la tiene</T> : <Barra etiqueta="VNI" valor={e.vni} color={colorNivel(c, nivel(e.vni))} />}
          </View>
        ))}
      </Tarjeta>

      {coeficientes(INFO_MODELO.sonda, 'Coeficientes · sonda')}
      {coeficientes(INFO_MODELO.vni, 'Coeficientes · VNI')}

      <Seccion titulo="Cómo se lee">
        <Fila titulo="Coeficiente positivo" detalle="Más valor de la variable, más riesgo" chevron={false} />
        <Fila titulo="Semáforo" detalle={`Verde < ${MODELO.riesgoBajo * 100} % · ámbar < ${MODELO.riesgoAlto * 100} % · rojo ≥ ${MODELO.riesgoAlto * 100} %`} chevron={false} ultimo />
      </Seccion>

      <Seccion titulo="Limitaciones">
        <Fila titulo="Pacientes de ensayos (PRO-ACT)" detalle="Más jóvenes y con progresión más lenta que en consulta." chevron={false} />
        <Fila titulo="Momento del evento" detalle="Solo se sabe entre qué visitas ocurrió." chevron={false} />
        <Fila titulo="Muerte como riesgo competitivo" detalle="No se modela en esta versión." chevron={false} />
        <Fila titulo="La sonda es también una decisión" detalle="Depende del paciente y del centro, no solo de la necesidad." chevron={false} ultimo />
      </Seccion>
    </Pantalla>
  );
}
