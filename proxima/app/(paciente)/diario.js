/**
 * Diario del paciente: cómo se encuentra, síntomas del día y notas
 * para comentar en la próxima visita.
 */

import { useState } from 'react';
import { Alert, Platform, Pressable, View } from 'react-native';

import { Boton, Campo, Chip, Pantalla, Segmentado, T, Tarjeta } from '../../src/componentes/ui';
import { useApp } from '../../src/datos/AppContext';
import { useTema } from '../../src/tema/useTema';
import { fechaCorta, hora } from '../../src/utilidades/fechas';

// Personalizable: síntomas que se pueden marcar
const SINTOMAS = ['Atragantamiento', 'Falta de aire', 'Cansancio', 'Caída', 'Poco apetito', 'Dolor', 'Mal descanso'];

export default function Diario() {
  const { diario, anadirDiario, borrarDiario } = useApp();
  const { c } = useTema();
  const [texto, setTexto] = useState('');
  const [sintomas, setSintomas] = useState([]);
  const [animo, setAnimo] = useState('bien');

  const alternar = (s) => setSintomas((a) => (a.includes(s) ? a.filter((x) => x !== s) : [...a, s]));

  const guardar = () => {
    if (!texto.trim() && !sintomas.length) return;
    anadirDiario({ texto: texto.trim(), sintomas, animo });
    setTexto('');
    setSintomas([]);
    setAnimo('bien');
  };

  const borrar = (id) => {
    if (Platform.OS === 'web') {
      if (window.confirm('¿Borrar esta entrada?')) borrarDiario(id);
      return;
    }
    Alert.alert('Borrar entrada', '¿Seguro?', [
      { text: 'Cancelar', style: 'cancel' },
      { text: 'Borrar', style: 'destructive', onPress: () => borrarDiario(id) },
    ]);
  };

  const colorAnimo = { bien: c.semaforo.bajo, regular: c.semaforo.vigilar, mal: c.semaforo.actuar };

  return (
    <Pantalla titulo="Diario" subtitulo="Lo que quieras recordar para la próxima visita.">
      <Tarjeta style={{ gap: 14 }}>
        <View style={{ gap: 6 }}>
          <T v="pequeno" suave>¿Cómo ha ido hoy?</T>
          <Segmentado
            valor={animo}
            onCambio={setAnimo}
            opciones={[
              { valor: 'bien', etiqueta: 'Bien' },
              { valor: 'regular', etiqueta: 'Regular' },
              { valor: 'mal', etiqueta: 'Mal' },
            ]}
          />
        </View>
        <View style={{ gap: 8 }}>
          <T v="pequeno" suave>Síntomas</T>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {SINTOMAS.map((s) => <Chip key={s} texto={s} activo={sintomas.includes(s)} onPress={() => alternar(s)} />)}
          </View>
        </View>
        <Campo
          etiqueta="Notas" value={texto} onChangeText={setTexto} multiline
          placeholder="Por ejemplo: me cuesta más tragar el agua" style={{ minHeight: 90, textAlignVertical: 'top' }}
        />
        <Boton titulo="Guardar" icono="add" onPress={guardar} desactivado={!texto.trim() && !sintomas.length} />
      </Tarjeta>

      {diario.length === 0 ? <T suave centrado>Todavía no hay entradas.</T> : null}

      {diario.map((e) => (
        <Pressable key={e.id} onLongPress={() => borrar(e.id)}>
          <Tarjeta>
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
              <T v="negrita">{fechaCorta(e.fecha)} · {hora(e.fecha)}</T>
              <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: colorAnimo[e.animo] }} />
            </View>
            {e.sintomas?.length ? (
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
                {e.sintomas.map((s) => <Chip key={s} texto={s} activo color={c.textoSuave} />)}
              </View>
            ) : null}
            {e.texto ? <T>{e.texto}</T> : null}
            <T v="pequeno" suave>
              {e.autor === 'cuidador' ? 'Escrito por el cuidador/a' : 'Escrito por el paciente'} · mantén pulsado para borrar
            </T>
          </Tarjeta>
        </Pressable>
      ))}
    </Pantalla>
  );
}
