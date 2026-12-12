/**
 * Ficha del paciente (vista profesional): riesgo actual, evolución del
 * riesgo visita a visita ("tabla de Juan"), subescalas, peso y FVC con
 * sus umbrales, y registros enviados desde casa.
 */

import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, View } from 'react-native';

import { GraficoLinea } from '../../../src/componentes/GraficoLinea';
import { TarjetaAnalisis } from '../../../src/componentes/TarjetaAnalisis';
import { analizar, exportar, prepararEntrada } from '../../../src/datos/analisis';
import { colorNivel, pct, TarjetaRiesgo } from '../../../src/componentes/TarjetaRiesgo';
import { Atras, Boton, Fila, Pantalla, Seccion, T, Tarjeta } from '../../../src/componentes/ui';
import { MODELO } from '../../../src/config/personalizar';
import { useApp } from '../../../src/datos/AppContext';
import { buscarPaciente } from '../../../src/datos/demo';
import { historialPaciente } from '../../../src/datos/historial';
import { subescalas } from '../../../src/modelo/alsfrs';
import { useTema } from '../../../src/tema/useTema';
import { fechaCorta } from '../../../src/utilidades/fechas';

export default function FichaPaciente() {
  const { id } = useLocalSearchParams();
  const { visitas, registros } = useApp();
  const { c } = useTema();
  const paciente = buscarPaciente(String(id));

  // Análisis del programa estadístico
  const [cargando, setCargando] = useState(false);
  const [resultado, setResultado] = useState(null);
  const [error, setError] = useState('');

  // Al cambiar de paciente, se borra el análisis anterior
  useEffect(() => {
    setResultado(null);
    setError('');
  }, [id]);
  const volver = () => (router.canGoBack() ? router.back() : router.replace('/panel'));

  if (!paciente) {
    return (
      <Pantalla izquierda={<Atras texto="Pacientes" onPress={volver} />} titulo="No encontrado">
        <T suave>No hay ningún paciente con el código {String(id)}.</T>
      </Pantalla>
    );
  }

  const h = historialPaciente(paciente, visitas, registros);
  const v = h.visitas;
  const serie = (fn) => v.map((x) => ({ x: x.mes, y: fn(x) }));
  const formatoMes = (m) => `m${Math.round(m)}`;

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

  return (
    <Pantalla
      izquierda={<Atras texto="Pacientes" onPress={volver} />}
      titulo={paciente.nombre}
      subtitulo={`${paciente.id} · ${paciente.edad} años · inicio ${paciente.inicioBulbar ? 'bulbar' : 'espinal'} · ${paciente.mesesPrevios + h.ultima.mes} meses desde los síntomas`}
    >
      <TarjetaRiesgo evaluacion={h.ultima.evaluacion} titulo={`Riesgo a ${MODELO.horizonteMeses} meses · visita del mes ${h.ultima.mes}`} />

      {h.estimacionCasa ? (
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

      <Boton titulo="Nueva visita (cuestionario + FVC)" icono="add-circle" onPress={() => router.push(`/cuestionario?modo=visita&paciente=${paciente.id}`)} />

      <Tarjeta>
        <T v="subtitulo">Programa estadístico</T>
        <T v="pequeno" suave>Envía las visitas y los registros de casa al programa y muestra su análisis.</T>
        <Boton
          titulo={cargando ? 'Analizando…' : 'Analizar con el programa estadístico'}
          icono="analytics"
          onPress={analizarAhora}
          desactivado={cargando}
        />
        <Boton titulo="Exportar datos (JSON)" icono="share-outline" variante="secundario" onPress={exportarDatos} />
        {cargando ? <ActivityIndicator color={c.acento} /> : null}
        {error ? <T color={c.peligro}>{error}</T> : null}
      </Tarjeta>

      {resultado ? <TarjetaAnalisis resultado={resultado} /> : null}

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

      <Tarjeta>
        <T v="subtitulo">Peso perdido</T>
        <GraficoLinea
          series={[{ nombre: 'Peso', datos: serie((x) => (100 * (h.pesoInicial - x.peso)) / h.pesoInicial) }]}
          yMin={0} yMax={Math.max(15, ...v.map((x) => (100 * (h.pesoInicial - x.peso)) / h.pesoInicial))}
          umbral={MODELO.umbralPesoPerdido} etiquetaUmbral={`${MODELO.umbralPesoPerdido} %`}
          formatoY={(x) => `${Math.round(x)}%`} formatoX={formatoMes}
        />
      </Tarjeta>

      <Tarjeta>
        <T v="subtitulo">FVC (% del predicho)</T>
        <GraficoLinea
          series={[{ nombre: 'FVC', datos: serie((x) => x.fvc) }]}
          yMin={0} yMax={120} umbral={MODELO.umbralFvc} etiquetaUmbral={`VNI < ${MODELO.umbralFvc} %`}
          formatoX={formatoMes}
        />
      </Tarjeta>

      {h.casa.length ? (
        <Seccion titulo="Registros desde casa">
          {[...h.casa].reverse().map((r, i) => (
            <Fila
              key={r.id}
              icono="home"
              titulo={`${fechaCorta(r.fecha)} · ALSFRS-R ${subescalas(r.respuestas).total}/48`}
              detalle={`${r.autor === 'cuidador' ? 'Cuidador/a' : 'Paciente'}${r.peso ? ` · ${r.peso} kg` : ''} · bulbar ${subescalas(r.respuestas).bulbar}/12 · resp. ${subescalas(r.respuestas).respiratorio}/12`}
              chevron={false}
              ultimo={i === h.casa.length - 1}
            />
          ))}
        </Seccion>
      ) : null}
    </Pantalla>
  );
}
