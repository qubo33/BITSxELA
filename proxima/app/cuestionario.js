/**
 * Cuestionario ALSFRS-R, una pregunta por pantalla.
 *
 * modo (parámetro de la ruta):
 *   invitado -> sin cuenta; muestra el resultado y no guarda nada
 *   semanal  -> paciente/cuidador; guarda el registro semanal (+ peso)
 *   visita   -> profesional en consulta; guarda una visita (+ peso, FVC, mes)
 *               y muestra el riesgo calculado con el modelo
 */

import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, View } from 'react-native';

import { colorNivel, TarjetaRiesgo } from '../src/componentes/TarjetaRiesgo';
import { Atras, BarraProgreso, Boton, Campo, Pantalla, Segmentado, T, Tarjeta } from '../src/componentes/ui';
import { useApp } from '../src/datos/AppContext';
import { BLOQUES, PREGUNTAS, subescalas } from '../src/modelo/alsfrs';
import { evaluarVisita } from '../src/modelo/riesgo';
import { useTema } from '../src/tema/useTema';

export default function Cuestionario() {
  const { modo = 'invitado', paciente: pacienteId } = useLocalSearchParams();
  const { anadirRegistro, anadirVisita, visitas, registros, buscarPaciente, sesion } = useApp();
  const { c } = useTema();

  const paciente = pacienteId ? buscarPaciente(pacienteId) : null;
  const visitasPaciente = useMemo(
    () => (paciente ? [...paciente.visitas, ...(visitas[paciente.id] ?? [])] : []),
    [paciente, visitas],
  );
  const ultimaVisita = visitasPaciente[visitasPaciente.length - 1];
  const ultimoPeso = modo === 'semanal'
    ? ([...registros].sort((a, b) => new Date(a.fecha) - new Date(b.fecha)).pop()?.peso ?? sesion?.pesoInicial)
    : (ultimaVisita?.peso ?? paciente?.pesoInicial);

  const [paso, setPaso] = useState(0);
  const [respuestas, setRespuestas] = useState({});
  const [conSonda, setConSonda] = useState(false);
  const [peso, setPeso] = useState(ultimoPeso ? String(ultimoPeso) : '');
  const [fvc, setFvc] = useState(String(ultimaVisita?.fvc ?? paciente?.fvcInicial ?? ''));
  const [mes, setMes] = useState(ultimaVisita ? String(ultimaVisita.mes + 3) : '0');
  const [resultado, setResultado] = useState(null);

  const pideDatos = modo !== 'invitado';
  const pasosTotales = PREGUNTAS.length + (pideDatos ? 1 : 0);
  const cerrar = () => (router.canGoBack() ? router.back() : router.replace('/'));

  const responder = (id, valor) => {
    const nuevas = { ...respuestas, [id]: valor };
    setRespuestas(nuevas);
    // Sin cuenta no hay pantalla de peso: tras la última pregunta, el resultado
    if (paso === PREGUNTAS.length - 1 && !pideDatos) {
      setTimeout(() => setResultado({ s: subescalas(nuevas) }), 180);
      return;
    }
    setTimeout(() => setPaso((p) => p + 1), 180); // pasa sola a la siguiente
  };

  const terminar = async () => {
    const datos = { respuestas, q5b: conSonda ? 1 : 0 };
    const numero = (t) => (t === '' ? undefined : Number(String(t).replace(',', '.')));

    if (modo === 'semanal') {
      const { enviado } = await anadirRegistro({ ...datos, peso: numero(peso) });
      setResultado({ s: subescalas(respuestas), enviado });
    } else if (modo === 'visita' && paciente) {
      const visita = {
        ...datos, origen: 'consulta', fecha: new Date().toISOString(),
        mes: numero(mes) ?? 0, peso: numero(peso), fvc: numero(fvc),
      };
      anadirVisita(paciente.id, visita);
      const evaluacion = evaluarVisita(visita, paciente, visitasPaciente[0]?.peso ?? paciente.pesoInicial ?? visita.peso, ultimaVisita ?? null, visitasPaciente[0] ?? null);
      setResultado({ s: subescalas(respuestas), evaluacion });
    } else {
      setResultado({ s: subescalas(respuestas) });
    }
  };

  // --- Resultado -----------------------------------------------------------
  if (resultado) {
    return (
      <Pantalla titulo="Resultado" subtitulo={paciente ? `${paciente.nombre} · ${paciente.id}` : undefined}>
        <Tarjeta style={{ alignItems: 'center' }}>
          <T suave>Puntuación total</T>
          <T v="numero">{resultado.s.total}<T suave> / 48</T></T>
        </Tarjeta>

        <Tarjeta style={{ gap: 14 }}>
          {Object.entries(BLOQUES).map(([clave, b]) => (
            <View key={clave} style={{ gap: 6 }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                <T>{modo === 'visita' ? b.nombre : b.nombreSencillo}</T>
                <T v="negrita">{resultado.s[clave]} / 12</T>
              </View>
              <BarraProgreso valor={resultado.s[clave] / 12} />
            </View>
          ))}
        </Tarjeta>

        {resultado.evaluacion ? <TarjetaRiesgo evaluacion={resultado.evaluacion} /> : null}

        {modo === 'semanal' && resultado.enviado ? (
          <Tarjeta>
            <View style={{ flexDirection: 'row', gap: 10, alignItems: 'center' }}>
              <Ionicons name="checkmark-circle" size={26} color={c.semaforo.bajo} />
              <T v="subtitulo">¡Gracias! Enviado a tu equipo</T>
            </View>
            <T suave>Lo verán en la próxima revisión. Si notas un cambio brusco, no esperes: llama a tu equipo.</T>
          </Tarjeta>
        ) : null}

        {modo === 'semanal' && resultado.enviado === false ? (
          <Tarjeta style={{ borderWidth: 1.5, borderColor: c.semaforo.vigilar }}>
            <View style={{ flexDirection: 'row', gap: 10, alignItems: 'center' }}>
              <Ionicons name="cloud-offline" size={26} color={c.semaforo.vigilar} />
              <T v="subtitulo">Guardado, pero sin enviar</T>
            </View>
            <T suave>No hay conexión con el servidor. Se queda guardado en este dispositivo y podrás reenviarlo desde Inicio.</T>
          </Tarjeta>
        ) : null}

        {modo === 'invitado' ? (
          <T v="pequeno" suave centrado>
            Este resultado no se ha guardado. Para guardarlo y compartirlo con tu equipo, entra como paciente.
          </T>
        ) : null}

        <Boton titulo="Hecho" onPress={cerrar} />
      </Pantalla>
    );
  }

  // --- Datos finales (peso, FVC, mes) --------------------------------------
  if (paso >= PREGUNTAS.length) {
    return (
      <Pantalla
        izquierda={<Atras onPress={() => setPaso(PREGUNTAS.length - 1)} />}
        titulo={modo === 'visita' ? 'Datos de la visita' : 'Peso'}
      >
        <BarraProgreso valor={1} />
        <Tarjeta style={{ gap: 14 }}>
          <Campo etiqueta="Peso (kg)" value={peso} onChangeText={setPeso} keyboardType="decimal-pad" placeholder="70.5" />
          {modo === 'visita' ? (
            <>
              <Campo etiqueta="FVC (% del predicho)" value={fvc} onChangeText={setFvc} keyboardType="decimal-pad" placeholder="80" />
              <Campo etiqueta="Mes de seguimiento" value={mes} onChangeText={setMes} keyboardType="number-pad" />
            </>
          ) : (
            <T v="pequeno" suave>Si no te has podido pesar esta semana, déjalo en blanco.</T>
          )}
        </Tarjeta>
        <Boton titulo="Terminar" icono="checkmark" onPress={terminar} />
      </Pantalla>
    );
  }

  // --- Una pregunta ---------------------------------------------------------
  const pregunta = PREGUNTAS[paso];
  const opciones = pregunta.tieneVariante && conSonda ? pregunta.opcionesConSonda : pregunta.opciones;
  const bloque = BLOQUES[pregunta.bloque];

  return (
    <Pantalla
      izquierda={<Atras texto={paso === 0 ? 'Cerrar' : 'Anterior'} onPress={() => (paso === 0 ? cerrar() : setPaso(paso - 1))} />}
      titulo={pregunta.titulo}
      subtitulo={`Pregunta ${paso + 1} de ${PREGUNTAS.length} · ${bloque.nombreSencillo}`}
    >
      <BarraProgreso valor={paso / pasosTotales} />

      {pregunta.tieneVariante ? (
        <View style={{ gap: 6 }}>
          <T v="pequeno" suave>¿Tiene sonda de gastrostomía?</T>
          <Segmentado
            valor={conSonda}
            onCambio={setConSonda}
            opciones={[{ valor: false, etiqueta: 'No' }, { valor: true, etiqueta: 'Sí' }]}
          />
        </View>
      ) : null}

      <View style={{ gap: 10 }}>
        {opciones.map(([valor, texto]) => {
          const elegida = respuestas[pregunta.id] === valor;
          return (
            <Pressable
              key={valor}
              onPress={() => responder(pregunta.id, valor)}
              style={({ pressed }) => ({
                flexDirection: 'row', alignItems: 'center', gap: 14, padding: 16, borderRadius: 14,
                backgroundColor: elegida ? `${c.acento}1F` : c.tarjeta,
                borderWidth: 2, borderColor: elegida ? c.acento : 'transparent',
                opacity: pressed ? 0.7 : 1,
              })}
            >
              <View style={{
                width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center',
                backgroundColor: elegida ? c.acento : c.campo,
              }}>
                <T v="negrita" color={elegida ? '#FFFFFF' : colorNivel(c, valor >= 3 ? 'bajo' : valor === 2 ? 'vigilar' : 'actuar')}>
                  {valor}
                </T>
              </View>
              <T style={{ flex: 1 }}>{texto}</T>
            </Pressable>
          );
        })}
      </View>
    </Pantalla>
  );
}
