/**
 * Junta todo lo que se sabe de un paciente y aplica el modelo:
 * visitas de consulta (demo + nuevas) y registros semanales desde casa.
 */

import { CUENTAS_DEMO } from '../config/personalizar';
import { evaluarVisita } from '../modelo/riesgo';

export function historialPaciente(paciente, visitasNuevas = {}, registrosCasa = []) {
  const visitas = [...paciente.visitas, ...(visitasNuevas[paciente.id] ?? [])]
    .sort((a, b) => a.mes - b.mes);
  const pesoInicial = visitas[0]?.peso;

  const evaluadas = visitas.map((v) => ({ ...v, evaluacion: evaluarVisita(v, paciente, pesoInicial) }));
  const ultima = evaluadas[evaluadas.length - 1];

  // En la demo, los registros guardados en el dispositivo son del paciente de prueba
  const casa = paciente.id === CUENTAS_DEMO.paciente.codigo
    ? [...registrosCasa].sort((a, b) => new Date(a.fecha) - new Date(b.fecha))
    : [];

  // Estimación con el último registro de casa (la FVC es la de la última consulta)
  let estimacionCasa = null;
  const ultimoCasa = casa[casa.length - 1];
  if (ultimoCasa && ultima) {
    const visitaCasa = {
      mes: ultima.mes,
      respuestas: ultimoCasa.respuestas,
      q5b: ultimoCasa.q5b,
      peso: ultimoCasa.peso ?? ultima.peso,
      fvc: ultima.fvc,
    };
    estimacionCasa = { fecha: ultimoCasa.fecha, evaluacion: evaluarVisita(visitaCasa, paciente, pesoInicial) };
  }

  return { visitas: evaluadas, ultima, pesoInicial, casa, estimacionCasa };
}

/** Riesgo más alto de la última evaluación (para ordenar la lista). */
export function riesgoMaximo(evaluacion) {
  if (!evaluacion) return -1;
  return Math.max(evaluacion.sonda ?? 0, evaluacion.vni ?? 0);
}
