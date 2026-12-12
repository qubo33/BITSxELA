/**
 * Gráfico de líneas sencillo con react-native-svg.
 *
 * series: [{ nombre, color, datos: [{ x, y }] }]
 * umbral: valor de la línea roja discontinua (opcional)
 */

import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, Line, Path, Text as SvgText } from 'react-native-svg';

import { useTema } from '../tema/useTema';
import { T } from './ui';

export function GraficoLinea({
  series, yMin = 0, yMax, umbral, etiquetaUmbral, alto = 170,
  formatoY = (v) => String(Math.round(v)), formatoX = (v) => String(v), leyenda = true,
}) {
  const { c } = useTema();
  const [ancho, setAncho] = useState(0);

  const puntos = series.flatMap((s) => s.datos);
  if (!puntos.length) {
    return <T suave v="pequeno">Todavía no hay datos.</T>;
  }

  const xs = puntos.map((p) => p.x);
  const xMin = Math.min(...xs);
  const xMax = Math.max(...xs);
  const techo = yMax ?? Math.max(...puntos.map((p) => p.y), umbral ?? 0) * 1.1;

  const m = { izq: 34, der: 10, arr: 10, aba: 22 };
  const w = Math.max(ancho - m.izq - m.der, 1);
  const h = alto - m.arr - m.aba;
  const px = (x) => m.izq + (xMax === xMin ? w / 2 : ((x - xMin) / (xMax - xMin)) * w);
  const py = (y) => m.arr + h - ((y - yMin) / (techo - yMin || 1)) * h;

  const marcasY = [yMin, yMin + (techo - yMin) / 2, techo];
  const marcasX = xMax === xMin ? [xMin] : [xMin, (xMin + xMax) / 2, xMax];

  return (
    <View style={{ gap: 6 }}>
      <View onLayout={(e) => setAncho(e.nativeEvent.layout.width)} style={{ height: alto }}>
        {ancho > 0 && (
          <Svg width={ancho} height={alto}>
            {marcasY.map((v) => (
              <Line key={`gy${v}`} x1={m.izq} x2={ancho - m.der} y1={py(v)} y2={py(v)}
                stroke={c.separador} strokeWidth={1} />
            ))}
            {marcasY.map((v) => (
              <SvgText key={`ty${v}`} x={m.izq - 6} y={py(v) + 4} fontSize={10}
                fill={c.textoSuave} textAnchor="end">{formatoY(v)}</SvgText>
            ))}
            {marcasX.map((v) => (
              <SvgText key={`tx${v}`} x={px(v)} y={alto - 4} fontSize={10}
                fill={c.textoSuave} textAnchor="middle">{formatoX(v)}</SvgText>
            ))}

            {umbral !== undefined && (
              <>
                <Line x1={m.izq} x2={ancho - m.der} y1={py(umbral)} y2={py(umbral)}
                  stroke={c.peligro} strokeWidth={1.5} strokeDasharray="5 4" />
                {etiquetaUmbral ? (
                  <SvgText x={ancho - m.der} y={py(umbral) - 5} fontSize={10} fill={c.peligro}
                    textAnchor="end">{etiquetaUmbral}</SvgText>
                ) : null}
              </>
            )}

            {series.map((s) => {
              const datos = [...s.datos].sort((a, b) => a.x - b.x);
              const d = datos.map((p, i) => `${i ? 'L' : 'M'}${px(p.x)} ${py(p.y)}`).join(' ');
              return (
                <Path key={`l${s.nombre}`} d={d} stroke={s.color ?? c.acento} strokeWidth={2.5}
                  fill="none" strokeLinejoin="round" strokeLinecap="round" />
              );
            })}
            {series.map((s) => s.datos.map((p) => (
              <Circle key={`p${s.nombre}${p.x}`} cx={px(p.x)} cy={py(p.y)} r={3.5}
                fill={c.tarjeta} stroke={s.color ?? c.acento} strokeWidth={2} />
            )))}
          </Svg>
        )}
      </View>
      {leyenda && series.length > 1 ? (
        <View style={{ flexDirection: 'row', gap: 14, flexWrap: 'wrap' }}>
          {series.map((s) => (
            <View key={`ley${s.nombre}`} style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: s.color ?? c.acento }} />
              <T v="pequeno" suave>{s.nombre}</T>
            </View>
          ))}
        </View>
      ) : null}
    </View>
  );
}
