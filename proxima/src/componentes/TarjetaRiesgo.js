/**
 * Tarjeta con el riesgo de sonda y de VNI a 6 meses y el mensaje
 * de qué llegará antes. Solo se muestra en la vista profesional.
 */

import { View } from 'react-native';

import { MODELO } from '../config/personalizar';
import { nivel } from '../modelo/riesgo';
import { useTema } from '../tema/useTema';
import { T, Tarjeta } from './ui';

const pct = (x) => (x === null || x === undefined ? '—' : `${Math.round(x * 100)} %`);

export function colorNivel(c, n) {
  return { bajo: c.semaforo.bajo, vigilar: c.semaforo.vigilar, actuar: c.semaforo.actuar }[n] ?? c.textoSuave;
}

function Bloque({ titulo, riesgo, yaTiene }) {
  const { c } = useTema();
  const color = yaTiene ? c.textoSuave : colorNivel(c, nivel(riesgo));
  return (
    <View style={{ flex: 1, gap: 4 }}>
      <T v="pequeno" suave>{titulo}</T>
      <T v="numero" color={color}>{yaTiene ? 'Ya' : pct(riesgo)}</T>
      <View style={{ height: 6, borderRadius: 3, backgroundColor: c.campo, overflow: 'hidden' }}>
        <View style={{ width: `${yaTiene ? 100 : Math.round((riesgo ?? 0) * 100)}%`, height: '100%', backgroundColor: color }} />
      </View>
    </View>
  );
}

export function TarjetaRiesgo({ evaluacion, titulo }) {
  const { c } = useTema();
  return (
    <Tarjeta>
      <T v="subtitulo">{titulo ?? `Riesgo en los próximos ${MODELO.horizonteMeses} meses`}</T>
      <View style={{ flexDirection: 'row', gap: 16 }}>
        <Bloque titulo="Sonda (gastrostomía)" riesgo={evaluacion.sonda} yaTiene={evaluacion.tiene.sonda} />
        <Bloque titulo="Ventilación (VNI)" riesgo={evaluacion.vni} yaTiene={evaluacion.tiene.vni} />
      </View>
      <View style={{ backgroundColor: `${colorNivel(c, evaluacion.nivel)}1A`, borderRadius: 10, padding: 12 }}>
        <T v="negrita" color={colorNivel(c, evaluacion.nivel)}>{evaluacion.mensaje}</T>
      </View>
    </Tarjeta>
  );
}

export { pct };
