/**
 * Avisos de la pantalla de inicio del paciente/cuidador.
 * Se calculan a partir de los registros semanales, los ajustes y la cita.
 */

import { DIAS, diaSemana, fechaCorta, inicioSemana, mismaSemana, sumarDias } from './fechas';

export function calcularAvisos({ registros, ajustes, cita, hoy = new Date() }) {
  const avisos = [];
  const diaRecordatorio = ajustes.recordatorioDia;
  const hechoEstaSemana = registros.some((r) => mismaSemana(r.fecha, hoy));

  // 1. Cuestionario de esta semana
  if (hechoEstaSemana) {
    avisos.push({
      id: 'semana-ok', tipo: 'ok', icono: 'checkmark-circle',
      titulo: 'Cuestionario de esta semana enviado',
      texto: 'Tu equipo médico ya puede verlo.',
    });
  } else if (diaSemana(hoy) >= diaRecordatorio) {
    avisos.push({
      id: 'semana-pendiente', tipo: 'pendiente', icono: 'alert-circle',
      titulo: 'Falta el cuestionario de esta semana',
      texto: 'Son unos 3 minutos. Puede rellenarlo el paciente o quien le cuida.',
      accion: 'cuestionario',
    });
  } else {
    avisos.push({
      id: 'semana-proximo', tipo: 'info', icono: 'time',
      titulo: `El ${DIAS[diaRecordatorio - 1]} toca el cuestionario semanal`,
      texto: 'Te avisaremos ese día.',
    });
  }

  // 2. Semanas anteriores sin datos (últimas 4)
  const lunes = inicioSemana(hoy);
  let perdidas = 0;
  for (let s = 1; s <= 4; s++) {
    const semana = sumarDias(lunes, -7 * s);
    if (!registros.some((r) => mismaSemana(r.fecha, semana))) perdidas++;
  }
  if (perdidas > 0) {
    avisos.push({
      id: 'semanas-perdidas', tipo: 'info', icono: 'calendar',
      titulo: perdidas === 1 ? 'Una semana sin datos' : `${perdidas} semanas sin datos`,
      texto: 'En el último mes. Cuantos más datos, mejor puede seguirte tu equipo.',
    });
  }

  // 3. Próxima cita
  if (cita) {
    const dias = Math.round((new Date(cita.fecha) - hoy) / 86400000);
    if (dias >= 0 && dias <= 14) {
      avisos.push({
        id: 'cita', tipo: 'cita', icono: 'medkit',
        titulo: `Próxima visita: ${fechaCorta(cita.fecha)}`,
        texto: cita.lugar,
      });
    }
  }

  // 4. Peso: aviso suave si ha bajado bastante desde el primer registro
  const ordenados = [...registros].sort((a, b) => new Date(a.fecha) - new Date(b.fecha));
  if (ordenados.length >= 2) {
    const primero = ordenados[0].peso;
    const ultimo = ordenados[ordenados.length - 1].peso;
    if (primero && ultimo && (primero - ultimo) / primero >= 0.05) {
      avisos.push({
        id: 'peso', tipo: 'info', icono: 'scale',
        titulo: 'El peso ha bajado en las últimas semanas',
        texto: 'Coméntalo en la próxima visita.',
      });
    }
  }

  return avisos;
}
