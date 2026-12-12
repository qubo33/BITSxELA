/**
 * Tendencia para paciente/cuidador: evolución de la puntuación y del peso,
 * explicada con palabras sencillas. No muestra porcentajes de riesgo:
 * eso lo comenta el equipo médico en consulta.
 */

import { Ionicons } from '@expo/vector-icons';
import { View } from 'react-native';

import { GraficoLinea } from '../../src/componentes/GraficoLinea';
import { Pantalla, T, Tarjeta } from '../../src/componentes/ui';
import { useApp } from '../../src/datos/AppContext';
import { BLOQUES, subescalas } from '../../src/modelo/alsfrs';
import { useTema } from '../../src/tema/useTema';
import { fechaCorta } from '../../src/utilidades/fechas';

function estado(diferencia) {
  if (diferencia <= -2) return { texto: 'Ha bajado', icono: 'arrow-down-circle', tipo: 'actuar' };
  if (diferencia === -1) return { texto: 'Ha bajado un poco', icono: 'remove-circle', tipo: 'vigilar' };
  return { texto: 'Estable', icono: 'checkmark-circle', tipo: 'bajo' };
}

export default function Tendencia() {
  const { registros } = useApp();
  const { c } = useTema();

  const ordenados = [...registros].sort((a, b) => new Date(a.fecha) - new Date(b.fecha));
  if (ordenados.length < 2) {
    return (
      <Pantalla titulo="Tendencia">
        <T suave>Con dos cuestionarios ya podrás ver cómo evolucionas.</T>
      </Pantalla>
    );
  }

  const semanas = ordenados.map((r, i) => ({ ...r, i, s: subescalas(r.respuestas) }));
  const ultimo = semanas[semanas.length - 1];
  const referencia = semanas[Math.max(0, semanas.length - 5)]; // hace unas 4 semanas
  const conPeso = semanas.filter((r) => r.peso);
  const etiqueta = (i) =>(semanas[i] ? fechaCorta(semanas[i].fecha).slice(4) : '');

  return (
    <Pantalla titulo="Tendencia" subtitulo={`Desde el ${fechaCorta(referencia.fecha)}`}>
      <Tarjeta style={{ gap: 12 }}>
        {Object.entries(BLOQUES).map(([clave, b]) => {
          const e = estado(ultimo.s[clave] - referencia.s[clave]);
          const color = c.semaforo[e.tipo];
          return (
            <View key={clave} style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
              <Ionicons name={e.icono} size={26} color={color} />
              <T style={{ flex: 1 }}>{b.nombreSencillo}</T>
              <T v="negrita" color={color}>{e.texto}</T>
            </View>
          );
        })}
      </Tarjeta>

      <Tarjeta>
        <T v="subtitulo">Puntuación total</T>
        <T v="pequeno" suave>De 0 a 48. Cuanto más alta, mejor.</T>
        <GraficoLinea
          series={[{ nombre: 'Total', datos: semanas.map((r) => ({ x: r.i, y: r.s.total })) }]}
          yMin={0} yMax={48} formatoX={etiqueta}
        />
      </Tarjeta>

      {conPeso.length ? (
        <Tarjeta>
          <T v="subtitulo">Peso</T>
          <GraficoLinea
            series={[{ nombre: 'Peso', datos: conPeso.map((r) => ({ x: r.i, y: r.peso })) }]}
            yMin={Math.floor(Math.min(...conPeso.map((r) => r.peso)) - 3)}
            formatoY={(v) => `${Math.round(v)}`} formatoX={etiqueta}
          />
          <T v="pequeno" suave>kg</T>
        </Tarjeta>
      ) : null}

      <T v="pequeno" suave centrado>
        Tu equipo médico ve estos datos. Si notas un cambio brusco, coméntalo sin esperar a la visita.
      </T>
    </Pantalla>
  );
}
