/**
 * Calendario del paciente/cuidador: días con cuestionario, diario y visitas.
 * Avisa si falta el cuestionario de esta semana.
 */

import { router } from 'expo-router';
import { useMemo, useState } from 'react';

import { Calendario } from '../../src/componentes/Calendario';
import { Boton, Fila, Pantalla, Seccion, T, Tarjeta } from '../../src/componentes/ui';
import { useApp } from '../../src/datos/AppContext';
import { proximaCita } from '../../src/datos/demo';
import { subescalas } from '../../src/modelo/alsfrs';
import { useTema } from '../../src/tema/useTema';
import { DIAS, fechaLarga, hora, isoDia, mismaSemana } from '../../src/utilidades/fechas';

export default function PantallaCalendario() {
  const { registros, diario, ajustes } = useApp();
  const { c } = useTema();
  const [seleccionado, setSeleccionado] = useState(isoDia(new Date()));
  const cita = proximaCita();

  const marcas = useMemo(() => {
    const m = {};
    const marcar = (fecha, tipo) => {
      const k = isoDia(fecha);
      m[k] = { ...(m[k] ?? {}), [tipo]: true };
    };
    registros.forEach((r) => marcar(r.fecha, 'cuestionario'));
    diario.forEach((e) => marcar(e.fecha, 'diario'));
    marcar(cita.fecha, 'cita');
    return m;
  }, [registros, diario, cita.fecha]);

  const hechoEstaSemana = registros.some((r) => mismaSemana(r.fecha, new Date()));
  const delDia = {
    registros: registros.filter((r) => isoDia(r.fecha) === seleccionado),
    diario: diario.filter((e) => isoDia(e.fecha) === seleccionado),
    cita: isoDia(cita.fecha) === seleccionado ? cita : null,
  };
  const vacio = !delDia.registros.length && !delDia.diario.length && !delDia.cita;

  return (
    <Pantalla titulo="Calendario">
      {!hechoEstaSemana ? (
        <Tarjeta style={{ borderWidth: 1.5, borderColor: c.semaforo.vigilar }}>
          <T v="negrita">Falta el cuestionario de esta semana</T>
          <T suave v="pequeno">El recordatorio está puesto los {DIAS[ajustes.recordatorioDia - 1]}.</T>
          <Boton titulo="Rellenar ahora" onPress={() => router.push('/cuestionario?modo=semanal')} />
        </Tarjeta>
      ) : null}

      <Tarjeta>
        <Calendario
          marcas={marcas}
          diaRecordatorio={ajustes.recordatorioDia}
          seleccionado={seleccionado}
          onSeleccionar={setSeleccionado}
        />
      </Tarjeta>

      <Seccion titulo={fechaLarga(`${seleccionado}T12:00:00`)}>
        {vacio ? <Fila titulo="Nada este día" chevron={false} ultimo /> : null}
        {delDia.cita ? (
          <Fila icono="medkit" colorIcono={c.cita} titulo={`Visita · ${hora(delDia.cita.fecha)}`}
            detalle={delDia.cita.lugar} ultimo={!delDia.registros.length && !delDia.diario.length} />
        ) : null}
        {delDia.registros.map((r, i) => (
          <Fila key={r.id} icono="clipboard" titulo={`Cuestionario · ${subescalas(r.respuestas).total}/48`}
            detalle={`${r.autor === 'cuidador' ? 'Por el cuidador/a' : 'Por el paciente'}${r.peso ? ` · ${r.peso} kg` : ''}`}
            ultimo={i === delDia.registros.length - 1 && !delDia.diario.length} />
        ))}
        {delDia.diario.map((e, i) => (
          <Fila key={e.id} icono="book" colorIcono={c.textoSuave} titulo={e.texto || 'Entrada del diario'}
            detalle={e.sintomas?.join(', ')} ultimo={i === delDia.diario.length - 1} />
        ))}
      </Seccion>
    </Pantalla>
  );
}
