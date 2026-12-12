/**
 * Muestra el resultado del programa estadístico: riesgo, resumen y gráficas.
 * Recibe el JSON de salida acordado con el servidor (ver src/datos/analisis.js).
 */

import { View } from 'react-native';

import { useTema } from '../tema/useTema';
import { fechaCorta, hora } from '../utilidades/fechas';
import { GraficoLinea } from './GraficoLinea';
import { TarjetaRiesgo } from './TarjetaRiesgo';
import { T, Tarjeta } from './ui';

/** Adapta el riesgo del servidor al formato que usa TarjetaRiesgo. */
function aEvaluacion(riesgo) {
  return {
    sonda: riesgo.sonda ?? null,
    vni: riesgo.vni ?? null,
    nivel: riesgo.nivel ?? 'sinDatos',
    mensaje: riesgo.mensaje ?? '',
    tiene: { sonda: !!riesgo.ya_sonda, vni: !!riesgo.ya_vni },
  };
}

function Grafica({ grafica }) {
  const { c } = useTema();
  const colores = [c.acento, c.semaforo.vigilar, c.textoSuave, c.semaforo.actuar];

  // Etiquetas del eje X: se usa la "etiqueta" de cada punto si existe
  const etiquetas = {};
  grafica.series.forEach((s) => s.puntos.forEach((p) => {
    if (p.etiqueta) etiquetas[p.x] = p.etiqueta;
  }));

  const series = grafica.series.map((s, i) => ({
    nombre: s.nombre,
    color: s.color ?? colores[i % colores.length],
    datos: s.puntos.filter((p) => p.y !== null && p.y !== undefined).map((p) => ({ x: p.x, y: p.y })),
  }));

  const unidad = grafica.unidad === '%' ? '%' : '';
  return (
    <Tarjeta>
      <T v="subtitulo">{grafica.titulo}</T>
      {grafica.unidad && grafica.unidad !== '%' ? <T v="pequeno" suave>{grafica.unidad}</T> : null}
      <GraficoLinea
        series={series}
        yMin={grafica.y_min ?? 0}
        yMax={grafica.y_max ?? undefined}
        umbral={grafica.umbral ?? undefined}
        etiquetaUmbral={grafica.umbral !== null && grafica.umbral !== undefined ? `${grafica.umbral}${unidad}` : undefined}
        formatoY={(v) => `${Math.round(v)}${unidad}`}
        formatoX={(x) => etiquetas[x] ?? String(Math.round(x))}
      />
    </Tarjeta>
  );
}

export function TarjetaAnalisis({ resultado }) {
  const { c } = useTema();
  return (
    <View style={{ gap: 14 }}>
      <View style={{ gap: 2 }}>
        <T v="titulo">Análisis estadístico</T>
        <T v="pequeno" suave>
          {resultado.generado ? `${fechaCorta(resultado.generado)} · ${hora(resultado.generado)}` : ''}
          {resultado.version_modelo ? ` · modelo ${resultado.version_modelo}` : ''}
        </T>
        {resultado.esEjemplo ? (
          <T v="pequeno" color={c.semaforo.vigilar}>Resultado de ejemplo (sin servidor)</T>
        ) : null}
      </View>

      {resultado.riesgo ? <TarjetaRiesgo evaluacion={aEvaluacion(resultado.riesgo)} /> : null}

      {resultado.resumen?.length ? (
        <Tarjeta>
          {resultado.resumen.map((frase) => (
            <View key={frase} style={{ flexDirection: 'row', gap: 8 }}>
              <T color={c.acento}>•</T>
              <T style={{ flex: 1 }}>{frase}</T>
            </View>
          ))}
        </Tarjeta>
      ) : null}

      {resultado.graficas.map((g) => <Grafica key={g.titulo} grafica={g} />)}
    </View>
  );
}
