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
import { historialPaciente } from '../../src/datos/historial';
import { comprobarModeloQ3, INFO_MODELO, INFO_MODELO_Q3, nivel } from '../../src/modelo/riesgo';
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
  q3_hoy: 'Pregunta 3 hoy',
  dias_en_ensayo: 'Días de seguimiento',
  dias_hasta_siguiente: 'Días hasta la predicción',
  bajada_previa: 'Bajada de Q3 desde la visita anterior',
  velocidad: 'Velocidad de Q3 (puntos/mes desde la 1.ª visita)',
  q1_hoy: 'Pregunta 1 hoy (habla)',
  q2_hoy: 'Pregunta 2 hoy (saliva)',
  meses_desde_sintomas: 'Meses desde los síntomas',
  peso_hoy: 'Peso hoy (kg)',
  fvc_hoy: 'FVC hoy (%)',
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
  const { visitas, todosLosPacientes, registrosDePaciente } = useApp();
  const { c } = useTema();
  const m = INFO_MODELO.metricas ?? {};
  const q3 = INFO_MODELO_Q3;
  const mq3 = q3.metricas ?? {};
  const prueba = comprobarModeloQ3();
  const coincide = prueba && prueba.diferenciaMaxima < 1e-6;
  const porcentaje = (x) => (x === null || x === undefined ? '—' : `${Math.round(x * 100)} %`);

  const ultimas = useMemo(() => todosLosPacientes
    .map((p) => ({ p, e: historialPaciente(p, visitas, registrosDePaciente(p.id)).actual }))
    .filter(({ e }) => e), [todosLosPacientes, visitas, registrosDePaciente]);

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
    <Pantalla
      titulo="Modelo"
      subtitulo={MODELO.usarModeloQ3
        ? `Sonda: logística ordinal de la deglución · VNI: logística · horizonte ${MODELO.horizonteMeses} meses`
        : `Regresión logística por landmarks · horizonte ${MODELO.horizonteMeses} meses`}
    >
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

      {MODELO.usarModeloQ3 ? (
        <>
          <Seccion
            titulo="Sonda · modelo ordinal de la deglución (Q3)"
            pie={`Predice el nivel de la pregunta 3 en la próxima visita. Riesgo de sonda = P(Q3 ≤ ${q3.umbral_sonda}).${q3.esEjemplo ? ' Coeficientes de ejemplo: se sustituyen al ejecutar modelos/modelo_ordinal.py.' : ''}`}
          >
            {q3.pistas.map((k) => (
              <Fila key={k} titulo={NOMBRES[k] ?? k} chevron={false}
                derecha={<T v="negrita" color={q3.coeficientes[k] > 0 ? c.semaforo.bajo : c.semaforo.actuar}>{q3.coeficientes[k] > 0 ? '+' : ''}{q3.coeficientes[k].toFixed(4)}</T>} />
            ))}
            <Fila titulo="Umbrales entre niveles" detalle={q3.umbrales.map((u) => u.toFixed(3)).join('  ·  ')} chevron={false} ultimo />
          </Seccion>

          <Seccion titulo="Validación del modelo de la deglución" pie="Con pacientes que el modelo no vio al entrenar.">
            <Fila titulo="Acierta el nivel exacto de Q3" chevron={false} derecha={<T v="negrita">{porcentaje(mq3.acierto_nivel_exacto)}</T>} />
            <Fila titulo="Regla simple «igual que hoy»" chevron={false} derecha={<T v="negrita">{porcentaje(mq3.acierto_regla_simple)}</T>} />
            <Fila
              titulo="Alarma de sonda (> 50 %)"
              detalle={mq3.alarma_sonda
                ? `Bien avisados ${mq3.alarma_sonda.bien_avisado} · falsas alarmas ${mq3.alarma_sonda.falsa_alarma} · se escapan ${mq3.alarma_sonda.no_avisado} · bien tranquilos ${mq3.alarma_sonda.bien_tranquilo}`
                : 'Se rellena al ejecutar el script'}
              chevron={false}
            />
            {mq3.analisis_limites ? mq3.analisis_limites.map((l) => (
              <Fila
                key={l.limite}
                titulo={`Avisar con más del ${Math.round(l.limite * 100)} %`}
                detalle={`Detecta ${l.detecta} de ${l.de} · ${l.avisos} avisos · aciertan ${l.avisos ? Math.round((100 * l.detecta) / l.avisos) : 0} %`}
                chevron={false}
              />
            )) : null}
            <Fila
              titulo="La app calcula lo mismo que Python"
              detalle={prueba ? `Diferencia máxima: ${prueba.diferenciaMaxima.toExponential(1)}` : 'Sin ejemplo de prueba'}
              chevron={false}
              ultimo
              derecha={<T v="negrita" color={coincide ? c.semaforo.bajo : c.semaforo.actuar}>{coincide ? '✓ Sí' : '✗ No'}</T>}
            />
          </Seccion>
        </>
      ) : coeficientes(INFO_MODELO.sonda, 'Coeficientes · sonda')}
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
