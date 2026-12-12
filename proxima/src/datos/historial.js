/**
 * Junta todo lo que se sabe de un paciente y aplica los modelos:
 * visitas de consulta (demo + nuevas) y cuestionarios enviados desde casa.
 * Sirve también para pacientes beta, que solo tienen datos iniciales
 * (peso y FVC) y cuestionarios de casa.
 */

import { curvaSonda, evaluarVisita } from '../modelo/riesgo';

const DIA_MS = 86400000;
const DIAS_POR_MES = 30.44;

export function historialPaciente(paciente, visitasNuevas = {}, registrosCasa = []) {
  const visitas = [...(paciente.visitas ?? []), ...(visitasNuevas[paciente.id] ?? [])]
    .sort((a, b) => a.mes - b.mes);
  const casa = [...registrosCasa].sort((a, b) => new Date(a.fecha) - new Date(b.fecha));
  const pesoInicial = visitas[0]?.peso ?? paciente.pesoInicial ?? casa.find((r) => r.peso)?.peso;

  // Cada visita se evalúa con la anterior (el modelo de Q3 usa cuánto bajó)
  const evaluadas = visitas.map((v, i) => ({
    ...v,
    evaluacion: evaluarVisita(v, paciente, pesoInicial, visitas[i - 1] ?? null),
  }));
  const ultima = evaluadas[evaluadas.length - 1] ?? null;

  // Estimación con el último cuestionario de casa. La FVC es la de la última
  // consulta o, si no hay consultas (pacientes beta), la FVC inicial.
  let estimacionCasa = null;
  let base = ultima ? { visita: ultima, anterior: visitas[visitas.length - 2] ?? null } : null;

  const ultimoCasa = casa[casa.length - 1];
  if (ultimoCasa) {
    const anteriorCasa = casa[casa.length - 2] ?? ultima ?? null;
    const diasDesdeAlta = paciente.creado
      ? Math.max(0, (new Date(ultimoCasa.fecha) - new Date(paciente.creado)) / DIA_MS)
      : null;
    const mes = ultima ? ultima.mes : Math.round((diasDesdeAlta ?? 0) / DIAS_POR_MES);
    const visitaCasa = {
      mes,
      diasSeguimiento: ultima ? ultima.mes * DIAS_POR_MES : (diasDesdeAlta ?? 0),
      respuestas: ultimoCasa.respuestas,
      q5b: ultimoCasa.q5b,
      peso: ultimoCasa.peso ?? ultima?.peso ?? pesoInicial,
      fvc: ultima?.fvc ?? paciente.fvcInicial ?? null,
    };
    estimacionCasa = {
      fecha: ultimoCasa.fecha,
      evaluacion: evaluarVisita(visitaCasa, paciente, pesoInicial, anteriorCasa),
    };
    base = { visita: visitaCasa, anterior: anteriorCasa };
  }

  // Lo más reciente que se sabe: el cuestionario de casa o, si no hay, la última consulta
  const actual = estimacionCasa?.evaluacion ?? ultima?.evaluacion ?? null;

  // Curva de probabilidad de sonda (modelo de Q3) desde lo más reciente
  const curva = base && actual && !actual.tiene.sonda ? curvaSonda(base.visita, base.anterior) : null;

  return { visitas: evaluadas, ultima, pesoInicial, casa, estimacionCasa, actual, curvaSonda: curva };
}

/** Riesgo más alto de una evaluación (para ordenar la lista). */
export function riesgoMaximo(evaluacion) {
  if (!evaluacion) return -1;
  return Math.max(evaluacion.sonda ?? 0, evaluacion.vni ?? 0);
}
