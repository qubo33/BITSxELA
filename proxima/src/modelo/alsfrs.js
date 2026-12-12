/**
 * Cuestionario ALSFRS-R: 12 preguntas, cada una de 4 (normal) a 0.
 *
 * IMPORTANTE: los textos están resumidos con nuestras palabras para la demo.
 * Antes de usarlo con pacientes, sustituidlos por la versión validada
 * en castellano o catalán que os indique el equipo médico.
 *
 * La pregunta 5 tiene dos versiones: 5a (sin sonda) y 5b (con sonda).
 * Si se contesta la 5b, se guarda q5b = 1: el modelo lo usa para saber
 * que el paciente ya tiene gastrostomía.
 */

export const BLOQUES = {
  bulbar: { nombre: 'Bulbar', nombreSencillo: 'Hablar y tragar', preguntas: ['q1', 'q2', 'q3'] },
  motorFino: { nombre: 'Motor fino', nombreSencillo: 'Manos', preguntas: ['q4', 'q5', 'q6'] },
  motorGrueso: { nombre: 'Motor grueso', nombreSencillo: 'Moverse y caminar', preguntas: ['q7', 'q8', 'q9'] },
  respiratorio: { nombre: 'Respiratorio', nombreSencillo: 'Respirar', preguntas: ['q10', 'q11', 'q12'] },
};

export const PREGUNTAS = [
  {
    id: 'q1', bloque: 'bulbar', titulo: 'Habla',
    opciones: [
      [4, 'Normal'],
      [3, 'Se nota algún cambio al hablar'],
      [2, 'Se entiende, pero a veces hay que repetir'],
      [1, 'Necesita apoyarse en otras formas de comunicarse'],
      [0, 'No puede hablar de forma útil'],
    ],
  },
  {
    id: 'q2', bloque: 'bulbar', titulo: 'Saliva',
    opciones: [
      [4, 'Normal'],
      [3, 'Algo más de saliva; puede babear un poco de noche'],
      [2, 'Bastante saliva; puede babear un poco de día'],
      [1, 'Mucha saliva; babea a menudo'],
      [0, 'Babea constantemente y necesita un pañuelo'],
    ],
  },
  {
    id: 'q3', bloque: 'bulbar', titulo: 'Tragar',
    opciones: [
      [4, 'Normal'],
      [3, 'Se atraganta de vez en cuando'],
      [2, 'Necesita cambiar la textura de la comida'],
      [1, 'Necesita alimentación por sonda como complemento'],
      [0, 'Solo se alimenta por sonda'],
    ],
  },
  {
    id: 'q4', bloque: 'motorFino', titulo: 'Escribir',
    opciones: [
      [4, 'Normal'],
      [3, 'Más lento o con peor letra, pero se entiende'],
      [2, 'No se entienden todas las palabras'],
      [1, 'Puede sujetar el bolígrafo, pero no escribir'],
      [0, 'No puede sujetar el bolígrafo'],
    ],
  },
  {
    id: 'q5', bloque: 'motorFino', titulo: 'Cortar la comida y usar cubiertos',
    tieneVariante: true,
    opciones: [ // 5a: sin sonda
      [4, 'Normal'],
      [3, 'Algo lento y torpe, pero sin ayuda'],
      [2, 'Corta casi todo, despacio y con algo de ayuda'],
      [1, 'Otra persona le corta la comida, pero come solo'],
      [0, 'Necesita que le den de comer'],
    ],
    opcionesConSonda: [ // 5b: con sonda
      [4, 'Normal'],
      [3, 'Torpe, pero maneja la sonda sin ayuda'],
      [2, 'Necesita algo de ayuda con tapones y conexiones'],
      [1, 'Ayuda un poco a quien le cuida'],
      [0, 'No puede hacer ninguna parte de la tarea'],
    ],
  },
  {
    id: 'q6', bloque: 'motorFino', titulo: 'Vestirse e higiene',
    opciones: [
      [4, 'Normal'],
      [3, 'Lo hace solo, con más esfuerzo o más despacio'],
      [2, 'A veces necesita ayuda o usa adaptaciones'],
      [1, 'Necesita ayuda de otra persona'],
      [0, 'Depende totalmente de otra persona'],
    ],
  },
  {
    id: 'q7', bloque: 'motorGrueso', titulo: 'Girarse en la cama',
    opciones: [
      [4, 'Normal'],
      [3, 'Algo lento y torpe, pero sin ayuda'],
      [2, 'Puede girarse o colocar las sábanas solo, con mucha dificultad'],
      [1, 'Empieza el movimiento, pero no puede terminarlo solo'],
      [0, 'No puede sin ayuda'],
    ],
  },
  {
    id: 'q8', bloque: 'motorGrueso', titulo: 'Caminar',
    opciones: [
      [4, 'Normal'],
      [3, 'Algunas dificultades al caminar'],
      [2, 'Camina con ayuda (bastón, andador u otra persona)'],
      [1, 'Mueve las piernas, pero no puede caminar'],
      [0, 'No hay movimiento voluntario de las piernas'],
    ],
  },
  {
    id: 'q9', bloque: 'motorGrueso', titulo: 'Subir escaleras',
    opciones: [
      [4, 'Normal'],
      [3, 'Más despacio'],
      [2, 'Algo inestable o se cansa'],
      [1, 'Necesita ayuda'],
      [0, 'No puede'],
    ],
  },
  {
    id: 'q10', bloque: 'respiratorio', titulo: 'Falta de aire',
    opciones: [
      [4, 'No'],
      [3, 'Al caminar'],
      [2, 'Al comer, ducharse o vestirse'],
      [1, 'En reposo, sentado o tumbado'],
      [0, 'Mucha dificultad; se valora ayuda para respirar'],
    ],
  },
  {
    id: 'q11', bloque: 'respiratorio', titulo: 'Respirar tumbado',
    opciones: [
      [4, 'Sin dificultad'],
      [3, 'Algo de dificultad de noche; no usa más de dos almohadas'],
      [2, 'Necesita más de dos almohadas para dormir'],
      [1, 'Solo puede dormir sentado'],
      [0, 'No puede dormir por la falta de aire'],
    ],
  },
  {
    id: 'q12', bloque: 'respiratorio', titulo: 'Ayuda para respirar',
    opciones: [
      [4, 'Ninguna'],
      [3, 'Usa ventilación (BiPAP) a ratos'],
      [2, 'Usa BiPAP toda la noche'],
      [1, 'Usa BiPAP día y noche'],
      [0, 'Ventilación invasiva (intubación o traqueostomía)'],
    ],
  },
];

/** Puntuaciones por bloque y total a partir de las respuestas {q1..q12}. */
export function subescalas(r) {
  const suma = (ids) => ids.reduce((s, id) => s + (Number(r[id]) || 0), 0);
  return {
    bulbar: suma(BLOQUES.bulbar.preguntas),
    motorFino: suma(BLOQUES.motorFino.preguntas),
    motorGrueso: suma(BLOQUES.motorGrueso.preguntas),
    respiratorio: suma(BLOQUES.respiratorio.preguntas),
    total: suma(PREGUNTAS.map((p) => p.id)),
  };
}
