/**
 * Calendario mensual (lunes a domingo).
 *
 * marcas: { 'YYYY-MM-DD': { cuestionario, diario, cita } }
 * diaRecordatorio: 1-7, los días de la semana del cuestionario salen con un aro.
 */

import { Ionicons } from '@expo/vector-icons';
import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { DIAS_CORTOS, MESES, diaSemana, isoDia } from '../utilidades/fechas';
import { useTema } from '../tema/useTema';
import { T } from './ui';

export function Calendario({ marcas = {}, diaRecordatorio, seleccionado, onSeleccionar }) {
  const { c } = useTema();
  const hoy = new Date();
  const [mes, setMes] = useState(new Date(hoy.getFullYear(), hoy.getMonth(), 1));

  const primerDia = new Date(mes.getFullYear(), mes.getMonth(), 1);
  const diasMes = new Date(mes.getFullYear(), mes.getMonth() + 1, 0).getDate();
  const huecos = diaSemana(primerDia) - 1;
  const celdas = [
    ...Array(huecos).fill(null),
    ...Array.from({ length: diasMes }, (_, i) => new Date(mes.getFullYear(), mes.getMonth(), i + 1)),
  ];
  while (celdas.length % 7) celdas.push(null);

  const cambiarMes = (n) => setMes(new Date(mes.getFullYear(), mes.getMonth() + n, 1));

  return (
    <View style={{ gap: 10 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <T v="subtitulo" style={{ textTransform: 'capitalize' }}>
          {MESES[mes.getMonth()]} {mes.getFullYear()}
        </T>
        <View style={{ flexDirection: 'row', gap: 18 }}>
          <Pressable onPress={() => cambiarMes(-1)} hitSlop={10}>
            <Ionicons name="chevron-back" size={22} color={c.acento} />
          </Pressable>
          <Pressable onPress={() => cambiarMes(1)} hitSlop={10}>
            <Ionicons name="chevron-forward" size={22} color={c.acento} />
          </Pressable>
        </View>
      </View>

      <View style={{ flexDirection: 'row' }}>
        {DIAS_CORTOS.map((d) => (
          <T key={d} v="pequeno" suave centrado style={{ flex: 1, fontWeight: '600' }}>{d}</T>
        ))}
      </View>

      <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
        {celdas.map((dia, i) => {
          if (!dia) return <View key={`v${i}`} style={{ width: `${100 / 7}%`, height: 48 }} />;
          const iso = isoDia(dia);
          const marca = marcas[iso] ?? {};
          const esHoy = iso === isoDia(hoy);
          const esSeleccionado = iso === seleccionado;
          const esRecordatorio = diaSemana(dia) === diaRecordatorio;
          return (
            <Pressable
              key={iso}
              onPress={() => onSeleccionar?.(iso)}
              style={{ width: `${100 / 7}%`, height: 48, alignItems: 'center', justifyContent: 'center', gap: 3 }}
            >
              <View style={{
                width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center',
                backgroundColor: esSeleccionado ? c.acento : 'transparent',
                borderWidth: esRecordatorio && !esSeleccionado ? 1 : 0,
                borderColor: c.separador,
              }}>
                <T
                  color={esSeleccionado ? '#FFFFFF' : esHoy ? c.acento : c.texto}
                  style={{ fontWeight: esHoy || esSeleccionado ? '700' : '400' }}
                >
                  {dia.getDate()}
                </T>
              </View>
              <View style={{ flexDirection: 'row', gap: 3, height: 5 }}>
                {marca.cuestionario ? <Punto color={c.acento} /> : null}
                {marca.cita ? <Punto color={c.cita} /> : null}
                {marca.diario ? <Punto color={c.textoSuave} /> : null}
              </View>
            </Pressable>
          );
        })}
      </View>

      <View style={{ flexDirection: 'row', gap: 14, flexWrap: 'wrap' }}>
        <Leyenda color={c.acento} texto="Cuestionario" />
        <Leyenda color={c.cita} texto="Visita" />
        <Leyenda color={c.textoSuave} texto="Diario" />
      </View>
    </View>
  );
}

function Punto({ color }) {
  return <View style={{ width: 5, height: 5, borderRadius: 3, backgroundColor: color }} />;
}

function Leyenda({ color, texto }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
      <Punto color={color} />
      <T v="pequeno" suave>{texto}</T>
    </View>
  );
}
