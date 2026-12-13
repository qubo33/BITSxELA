/**
 * DATOS INVENTADOS para la demo. Ningún paciente es real.
 *
 * Cuando el programa de estadística esté listo, aquí no deben ir datos de
 * pacientes reales: la app de demo solo usa pacientes sintéticos.
 */

import { inicioSemana, sumarDias } from '../utilidades/fechas';

const limitar = (x) => Math.max(0, Math.min(4, Math.round(x)));

/**
 * Genera visitas de consulta (cada 3 meses) con un empeoramiento progresivo.
 * v = puntos que pierde cada pregunta al mes en cada bloque.
 */
function crearVisitas({ vBulbar, vMotor, vResp, peso0, perdidaMes, fvc0, caidaFvc, meses }) {
  return meses.map((mes) => {
    const q = (base, v) => limitar(base - v * mes);
    const respuestas = {
      q1: q(4, vBulbar), q2: q(4, vBulbar * 0.8), q3: q(4, vBulbar * 0.9),
      q4: q(3.6, vMotor), q5: q(3.6, vMotor), q6: q(3.5, vMotor),
      q7: q(3.8, vMotor), q8: q(3.6, vMotor), q9: q(3.4, vMotor),
      q10: q(4, vResp), q11: q(4, vResp * 0.9), q12: q(4.4, vResp * 0.5),
    };
    return {
      id: `consulta-${mes}`,
      origen: 'consulta',
      mes,
      respuestas,
      q5b: 0,
      peso: Math.round((peso0 * (1 - (perdidaMes * mes) / 100)) * 10) / 10,
      fvc: Math.round(fvc0 - caidaFvc * mes),
    };
  });
}

export const PACIENTES = [
  {
    id: 'ELA-001', nombre: 'Juan', edad: 58, sexo: 'H', inicioBulbar: 1, mesesPrevios: 10,
    visitas: crearVisitas({ vBulbar: 0.17, vMotor: 0.06, vResp: 0.05, peso0: 78, perdidaMes: 1.0, fvc0: 92, caidaFvc: 1.6, meses: [0, 3, 6, 9] }),
  },
  {
    id: 'ELA-002', nombre: 'Marta', edad: 64, sexo: 'M', inicioBulbar: 0, mesesPrevios: 14,
    visitas: crearVisitas({ vBulbar: 0.04, vMotor: 0.1, vResp: 0.16, peso0: 62, perdidaMes: 0.4, fvc0: 80, caidaFvc: 3.2, meses: [0, 3, 6, 9] }),
  },
  {
    id: 'ELA-003', nombre: 'Pere', edad: 51, sexo: 'H', inicioBulbar: 0, mesesPrevios: 20,
    visitas: crearVisitas({ vBulbar: 0.02, vMotor: 0.05, vResp: 0.02, peso0: 84, perdidaMes: 0.2, fvc0: 98, caidaFvc: 0.6, meses: [0, 3, 6, 9, 12] }),
  },
  {
    id: 'ELA-004', nombre: 'Laia', edad: 69, sexo: 'M', inicioBulbar: 1, mesesPrevios: 6,
    visitas: crearVisitas({ vBulbar: 0.25, vMotor: 0.12, vResp: 0.12, peso0: 58, perdidaMes: 1.4, fvc0: 75, caidaFvc: 3.0, meses: [0, 3, 6] }),
  },
  {
    id: 'ELA-005', nombre: 'Jordi', edad: 47, sexo: 'H', inicioBulbar: 0, mesesPrevios: 9,
    visitas: crearVisitas({ vBulbar: 0.06, vMotor: 0.14, vResp: 0.1, peso0: 90, perdidaMes: 0.5, fvc0: 88, caidaFvc: 2.4, meses: [0, 3, 6, 9] }),
  },
  {
    id: 'ELA-006', nombre: 'Núria', edad: 55, sexo: 'M', inicioBulbar: 0, mesesPrevios: 30,
    visitas: crearVisitas({ vBulbar: 0.01, vMotor: 0.03, vResp: 0.01, peso0: 66, perdidaMes: 0.1, fvc0: 101, caidaFvc: 0.3, meses: [0, 3, 6, 9, 12] }),
  },
];

export function buscarPaciente(id) {
  return PACIENTES.find((p) => p.id === id);
}

/** Próxima cita de demo: dentro de 9 días a las 10:30. */
export function proximaCita(hoy = new Date()) {
  const d = sumarDias(hoy, 9);
  d.setHours(10, 30, 0, 0);
  return { fecha: d.toISOString(), lugar: 'Unidad de ELA · Consulta 3' };
}

/**
 * Registros semanales de ejemplo para que el paciente de demo no empiece
 * con la app vacía: las 5 semanas anteriores a la actual.
 */
export function registrosSemilla(hoy = new Date()) {
  const paciente = PACIENTES[0];
  const ultima = paciente.visitas[paciente.visitas.length - 1];
  const lunes = inicioSemana(hoy);
  const registros = [];
  for (let semana = 5; semana >= 1; semana--) {
    const fecha = sumarDias(lunes, -7 * semana + 1);
    fecha.setHours(11, 0, 0, 0);
    const bajada = semana <= 2 ? 1 : 0; // en las últimas semanas empeora un poco el habla
    registros.push({
      id: `semilla-${semana}`,
      pacienteId: paciente.id,
      enviado: true,
      fecha: fecha.toISOString(),
      autor: semana % 2 ? 'paciente' : 'cuidador',
      respuestas: { ...ultima.respuestas, q1: Math.max(0, ultima.respuestas.q1 - bajada) },
      q5b: 0,
      peso: Math.round((ultima.peso - (5 - semana) * 0.3) * 10) / 10,
    });
  }
  return registros;
}
