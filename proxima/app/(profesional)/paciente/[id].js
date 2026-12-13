/**
 * Ficha del paciente (vista profesional): riesgo actual, evolución del
 * riesgo visita a visita ("tabla de Juan"), subescalas, peso y FVC con
 * sus umbrales, cuestionarios enviados desde casa y análisis del programa
 * estadístico. Los pacientes de prueba (BETA-xxx) se actualizan solos.
 */

import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Platform, View } from 'react-native';

import { GraficoLinea } from '../../../src/componentes/GraficoLinea';
import { TarjetaAnalisis } from '../../../src/componentes/TarjetaAnalisis';
import { colorNivel, pct, TarjetaRiesgo } from '../../../src/componentes/TarjetaRiesgo';
import { Atras, Boton, Fila, Pantalla, Seccion, T, Tarjeta } from '../../../src/componentes/ui';
import { MODELO, SERVIDOR } from '../../../src/config/personalizar';
import { useApp } from '../../../src/datos/AppContext';
import { analizar, exportar, prepararEntrada } from '../../../src/datos/analisis';
import { historialPaciente } from '../../../src/datos/historial';
import { PREGUNTAS, subescalas } from '../../../src/modelo/alsfrs';
import { INFO_MODELO_Q3 } from '../../../src/modelo/riesgo';
import { useTema } from '../../../src/tema/useTema';
import { fechaCorta, hora } from '../../../src/utilidades/fechas';

/** Texto del nivel de Q3 más cercano al valor esperado (de las respuestas del cuestionario). */
function textoQ3(valor) {
  const opciones = PREGUNTAS.find((p) => p.id === 'q3').opciones;
  const nivel = Math.max(0, Math.min(4, Math.round(valor)));
  return opciones.find(([v]) => v === nivel)?.[1] ?? '';
}

function confirmar(titulo, texto, accion) {
  if (Platform.OS === 'web') {
    if (window.confirm(`${titulo}\n\n${texto}`)) accion();
    return;
  }
  Alert.alert(titulo, texto, [
    { text: 'Cancelar', style: 'cancel' },
    { text: 'Borrar', style: 'destructive', onPress: accion },
  ]);
}

export default function FichaPaciente() {
  const { id } = useLocalSearchParams();
  const {
    visitas, buscarPaciente, registrosDePaciente, cargarPacientesBeta, borrarPacienteBeta, estadoServidor,
  } = useApp();
  const { c } = useTema();
  const paciente = buscarPaciente(String(id));
  const esBeta = String(id).startsWith('BETA-');

  // Análisis del programa estadístico
  const [cargando, setCargando] = useState(false);
  const [resultado, setResultado] = useState(null);
  const [error, setError] = useState('');

  // Al cambiar de paciente, se borra el análisis anterior
  useEffect(() => {
    setResultado(null);
    setError('');
  }, [id]);

  // Paciente beta: se recargan sus cuestionarios del servidor cada pocos segundos
  useFocusEffect(useCallback(() => {
    if (!esBeta) return undefined;
    cargarPacientesBeta();
    const temporizador = setInterval(cargarPacientesBeta, SERVIDOR.segundosActualizar * 1000);
    return () => clearInterval(temporizador);
  }, [esBeta, cargarPacientesBeta]));

  const volver = () => (router.canGoBack() ? router.back() : router.replace('/panel'));

  if (!paciente) {
    return (
      <Pantalla izquierda={<Atras texto="Pacientes" onPress={volver} />} titulo={esBeta ? 'Cargando…' : 'No encontrado'}>
        {esBeta && estadoServidor.ok !== false ? <ActivityIndicator color={c.acento} /> : null}
        <T suave>
          {esBeta
            ? (estadoServidor.ok === false ? estadoServidor.mensaje : 'Buscando el paciente en el servidor.')
            : `No hay ningún paciente con el código ${String(id)}.`}
        </T>
      </Pantalla>
    );
  }

  const h = historialPaciente(paciente, visitas, registrosDePaciente(paciente.id));
  const v = h.visitas;
  const serie = (fn) => v.map((x) => ({ x: x.mes, y: fn(x) }));
  const formatoMes = (m) => `m${Math.round(m)}`;
  const mesesSintomas = paciente.mesesPrevios + (h.ultima?.mes ?? 0);

  // Cuestionarios de casa en el tiempo (semanas desde el primero)
  const inicioCasa = h.casa[0] ? new Date(h.casa[0].fecha) : null;
  const semanasCasa = h.casa.map((r) => ({
    x: Math.round(((new Date(r.fecha) - inicioCasa) / (7 * 86400000)) * 10) / 10,
    s: subescalas(r.respuestas),
    etiqueta: fechaCorta(r.fecha).slice(4),
  }));
  const etiquetaCasa = (x) => semanasCasa.find((p) => p.x === x)?.etiqueta ?? '';

  const entrada = () => prepararEntrada(paciente, h.visitas, h.casa);

  const analizarAhora = async () => {
    setCargando(true);
    setError('');
    try {
      setResultado(await analizar(entrada()));
    } catch (e) {
      setError(e.message);
    } finally {
      setCargando(false);
    }
  };

  const exportarDatos = async () => {
    try {
      await exportar(entrada());
    } catch (e) {
      setError(`No se ha podido exportar: ${e.message}`);
    }
  };

  const borrar = () => confirmar('Borrar paciente de prueba', `Se borrarán ${paciente.id} y sus cuestionarios del servidor.`, async () => {
    try {
      await borrarPacienteBeta(paciente.id);
      router.replace('/panel');
    } catch (e) {
      setError(e.message);
    }
  });

  return (
    <Pantalla
      izquierda={<Atras texto="Pacientes" onPress={volver} />}
      titulo={paciente.nombre}
      subtitulo={`${paciente.id} · ${paciente.edad ?? '?'} años · inicio ${paciente.inicioBulbar ? 'bulbar' : 'espinal'} · ${mesesSintomas} meses desde los síntomas`}
    >
      {paciente.beta ? (
        <Tarjeta style={{ flexDirection: 'row', alignItems: 'center', gap: 16 }}>
          <View style={{ flex: 1 }}>
            <T v="pequeno" suave>Paciente de prueba · acceso</T>
            <T v="titulo" color={c.acento}>{paciente.id}</T>
            <T v="negrita">PIN {paciente.pin}</T>
          </View>
          <View style={{ alignItems: 'flex-end' }}>
            <T v="pequeno" suave>Inicial</T>
            <T v="pequeno">{paciente.pesoInicial ?? '—'} kg · FVC {paciente.fvcInicial ?? '—'} %</T>
          </View>
        </Tarjeta>
      ) : null}

      {/* Riesgo principal */}
      {h.ultima ? (
        <TarjetaRiesgo evaluacion={h.ultima.evaluacion} titulo={`Riesgo a ${MODELO.horizonteMeses} meses · visita del mes ${h.ultima.mes}`} />
      ) : h.estimacionCasa ? (
        <TarjetaRiesgo
          evaluacion={h.estimacionCasa.evaluacion}
          titulo={`Riesgo a ${MODELO.horizonteMeses} meses · cuestionario del ${fechaCorta(h.estimacionCasa.fecha)}`}
        />
      ) : (
        <Tarjeta>
          <T v="subtitulo">Todavía no hay cuestionarios</T>
          <T suave>Cuando el paciente o su cuidador/a rellene el primero, el riesgo aparecerá aquí solo.</T>
        </Tarjeta>
      )}

      {h.ultima && h.estimacionCasa ? (
        <Tarjeta>
          <T v="negrita">Actualizado con datos de casa</T>
          <T v="pequeno" suave>
            Último cuestionario semanal ({fechaCorta(h.estimacionCasa.fecha)}), con la FVC de la última consulta.
          </T>
          <View style={{ flexDirection: 'row', gap: 16 }}>
            <T>Sonda <T v="negrita" color={colorNivel(c, h.estimacionCasa.evaluacion.nivel)}>{h.estimacionCasa.evaluacion.tiene.sonda ? 'ya' : pct(h.estimacionCasa.evaluacion.sonda)}</T></T>
            <T>VNI <T v="negrita" color={colorNivel(c, h.estimacionCasa.evaluacion.nivel)}>{h.estimacionCasa.evaluacion.tiene.vni ? 'ya' : pct(h.estimacionCasa.evaluacion.vni)}</T></T>
          </View>
        </Tarjeta>
      ) : null}

      {h.curvaSonda && MODELO.usarModeloQ3 ? (() => {
        const seisMeses = h.curvaSonda.find((p) => p.dias === 180) ?? h.curvaSonda[h.curvaSonda.length - 1];
        const cruce = h.curvaSonda.find((p) => p.riesgo !== null && p.riesgo >= 0.5);
        return (
          <>
            <Tarjeta>
              <T v="subtitulo">¿Cuándo necesitará la sonda?</T>
              <T v="pequeno" suave>
                Probabilidad de que la deglución (Q3) baje a {INFO_MODELO_Q3.umbral_sonda} o menos
                {INFO_MODELO_Q3.esEjemplo ? ' · coeficientes de ejemplo' : ''}.
              </T>
              <GraficoLinea
                series={[{ nombre: 'Sonda', color: c.semaforo.actuar, datos: h.curvaSonda.filter((p) => p.riesgo !== null).map((p) => ({ x: p.dias / 30.44, y: p.riesgo * 100 })) }]}
                yMin={0} yMax={100} umbral={50} etiquetaUmbral="50 %: hablar de la sonda"
                formatoY={(x) => `${Math.round(x)}%`}
                formatoX={(m) => `${Math.round(m)} m`}
              />
              <T v="negrita" color={cruce ? c.semaforo.actuar : c.semaforo.bajo}>
                {cruce
                  ? `Pasa del 50 % hacia los ${Math.round(cruce.dias / 30.44)} meses (${cruce.dias} días)`
                  : 'No pasa del 50 % en un año'}
              </T>
            </Tarjeta>

            <Tarjeta>
              <T v="subtitulo">Deglución esperada (Q3)</T>
              <T v="pequeno" suave>Valor medio esperado de la pregunta 3, de 0 (solo sonda) a 4 (come normal).</T>
              <GraficoLinea
                series={[{ nombre: 'Q3 esperado', color: c.acento, datos: h.curvaSonda.filter((p) => p.q3Esperado !== null).map((p) => ({ x: p.dias / 30.44, y: p.q3Esperado })) }]}
                yMin={0} yMax={4} umbral={INFO_MODELO_Q3.umbral_sonda} etiquetaUmbral="criterio de sonda"
                formatoY={(x) => x.toFixed(0)}
                formatoX={(m) => `${Math.round(m)} m`}
              />
              {seisMeses?.q3Esperado !== null && seisMeses?.q3Esperado !== undefined ? (
                <T>
                  En {Math.round(seisMeses.dias / 30.44)} meses: <T v="negrita">≈ {seisMeses.q3Esperado.toFixed(1)}</T> · {textoQ3(seisMeses.q3Esperado)}
                </T>
              ) : null}
            </Tarjeta>
          </>
        );
      })() : null}

      <Boton titulo="Nueva visita (cuestionario + FVC)" icono="add-circle" onPress={() => router.push(`/cuestionario?modo=visita&paciente=${paciente.id}`)} />

      {/* Programa estadístico */}
      <Tarjeta>
        <T v="subtitulo">Programa estadístico</T>
        <T v="pequeno" suave>Envía las visitas y los cuestionarios de casa al programa y muestra su análisis.</T>
        <Boton
          titulo={cargando ? 'Analizando…' : 'Analizar con el programa estadístico'}
          icono="analytics"
          onPress={analizarAhora}
          desactivado={cargando || (!v.length && !h.casa.length)}
        />
        <Boton titulo="Exportar datos (JSON)" icono="share-outline" variante="secundario" onPress={exportarDatos} />
        {cargando ? <ActivityIndicator color={c.acento} /> : null}
        {error ? <T color={c.peligro}>{error}</T> : null}
      </Tarjeta>

      {resultado ? <TarjetaAnalisis resultado={resultado} /> : null}

      {/* Visitas de consulta */}
      {v.length ? (
        <>
          <Tarjeta>
            <T v="subtitulo">Evolución del riesgo</T>
            <GraficoLinea
              series={[
                { nombre: 'Sonda', color: c.acento, datos: v.filter((x) => x.evaluacion.sonda !== null).map((x) => ({ x: x.mes, y: x.evaluacion.sonda * 100 })) },
                { nombre: 'VNI', color: c.semaforo.vigilar, datos: v.filter((x) => x.evaluacion.vni !== null).map((x) => ({ x: x.mes, y: x.evaluacion.vni * 100 })) },
              ]}
              yMin={0} yMax={100} formatoY={(x) => `${Math.round(x)}%`} formatoX={formatoMes}
            />
          </Tarjeta>

          <Seccion titulo="Visita a visita">
            {[...v].reverse().map((x, i) => (
              <Fila
                key={x.id ?? `m${x.mes}`}
                titulo={`Mes ${x.mes} · ALSFRS-R ${subescalas(x.respuestas).total}/48`}
                detalle={x.evaluacion.mensaje}
                chevron={false}
                ultimo={i === v.length - 1}
                derecha={
                  <View style={{ alignItems: 'flex-end' }}>
                    <T v="pequeno">S {x.evaluacion.tiene.sonda ? 'ya' : pct(x.evaluacion.sonda)}</T>
                    <T v="pequeno">V {x.evaluacion.tiene.vni ? 'ya' : pct(x.evaluacion.vni)}</T>
                  </View>
                }
              />
            ))}
          </Seccion>

          <Tarjeta>
            <T v="subtitulo">Subescalas ALSFRS-R</T>
            <GraficoLinea
              series={[
                { nombre: 'Bulbar', color: c.acento, datos: serie((x) => subescalas(x.respuestas).bulbar) },
                { nombre: 'Respiratoria', color: c.semaforo.vigilar, datos: serie((x) => subescalas(x.respuestas).respiratorio) },
                { nombre: 'Motora', color: c.textoSuave, datos: serie((x) => (subescalas(x.respuestas).motorFino + subescalas(x.respuestas).motorGrueso) / 2) },
              ]}
              yMin={0} yMax={12} formatoX={formatoMes}
            />
          </Tarjeta>

          {h.pesoInicial ? (
            <Tarjeta>
              <T v="subtitulo">Peso perdido</T>
              <GraficoLinea
                series={[{ nombre: 'Peso', datos: v.filter((x) => x.peso).map((x) => ({ x: x.mes, y: (100 * (h.pesoInicial - x.peso)) / h.pesoInicial })) }]}
                yMin={0} yMax={Math.max(15, ...v.filter((x) => x.peso).map((x) => (100 * (h.pesoInicial - x.peso)) / h.pesoInicial))}
                umbral={MODELO.umbralPesoPerdido} etiquetaUmbral={`${MODELO.umbralPesoPerdido} %`}
                formatoY={(x) => `${Math.round(x)}%`} formatoX={formatoMes}
              />
            </Tarjeta>
          ) : null}

          <Tarjeta>
            <T v="subtitulo">FVC (% del predicho)</T>
            <GraficoLinea
              series={[{ nombre: 'FVC', datos: v.filter((x) => x.fvc !== undefined && x.fvc !== null).map((x) => ({ x: x.mes, y: x.fvc })) }]}
              yMin={0} yMax={120} umbral={MODELO.umbralFvc} etiquetaUmbral={`VNI < ${MODELO.umbralFvc} %`}
              formatoX={formatoMes}
            />
          </Tarjeta>
        </>
      ) : null}

      {/* Cuestionarios desde casa */}
      {semanasCasa.length >= 2 ? (
        <Tarjeta>
          <T v="subtitulo">Evolución desde casa</T>
          <GraficoLinea
            series={[
              { nombre: 'Bulbar', color: c.acento, datos: semanasCasa.map((p) => ({ x: p.x, y: p.s.bulbar })) },
              { nombre: 'Respiratoria', color: c.semaforo.vigilar, datos: semanasCasa.map((p) => ({ x: p.x, y: p.s.respiratorio })) },
            ]}
            yMin={0} yMax={12} formatoX={etiquetaCasa}
          />
        </Tarjeta>
      ) : null}

      {h.casa.length ? (
        <Seccion titulo={`Cuestionarios desde casa (${h.casa.length})`}>
          {[...h.casa].reverse().map((r, i) => (
            <Fila
              key={r.id}
              icono="home"
              titulo={`${fechaCorta(r.fecha)} ${hora(r.fecha)} · ALSFRS-R ${subescalas(r.respuestas).total}/48`}
              detalle={`${r.autor === 'cuidador' ? 'Cuidador/a' : 'Paciente'}${r.peso ? ` · ${r.peso} kg` : ''} · bulbar ${subescalas(r.respuestas).bulbar}/12 · resp. ${subescalas(r.respuestas).respiratorio}/12`}
              chevron={false}
              ultimo={i === h.casa.length - 1}
            />
          ))}
        </Seccion>
      ) : null}

      {paciente.beta ? (
        <Boton titulo="Borrar paciente de prueba" icono="trash" variante="texto" onPress={borrar} />
      ) : null}
    </Pantalla>
  );
}
