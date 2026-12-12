/**
 * Bienvenida: logo, acceso directo al cuestionario ALSFRS-R y
 * dos formas de entrar (profesional / paciente o cuidador).
 */

import { Ionicons } from '@expo/vector-icons';
import { Redirect, router } from 'expo-router';
import { ActivityIndicator, View } from 'react-native';

import { Logo } from '../src/componentes/Logo';
import { Boton, Pantalla, T, Tarjeta } from '../src/componentes/ui';
import { APP } from '../src/config/personalizar';
import { useApp } from '../src/datos/AppContext';
import { useTema } from '../src/tema/useTema';

export default function Bienvenida() {
  const { cargando, sesion } = useApp();
  const { c } = useTema();

  if (cargando) {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: c.fondo }}>
        <ActivityIndicator color={c.acento} />
      </View>
    );
  }
  if (sesion?.rol === 'paciente') return <Redirect href="/inicio" />;
  if (sesion?.rol === 'profesional') return <Redirect href="/panel" />;

  return (
    <Pantalla>
      <View style={{ alignItems: 'center', gap: 14, marginTop: 32, marginBottom: 8 }}>
        <Logo tamano={88} />
        <T v="tituloGrande" centrado>{APP.nombre}</T>
        <T suave centrado style={{ maxWidth: 320 }}>{APP.eslogan}</T>
      </View>

      <Tarjeta>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <Ionicons name="clipboard-outline" size={24} color={c.acento} />
          <T v="subtitulo">Cuestionario ALSFRS-R</T>
        </View>
        <T suave>
          12 preguntas sobre hablar, tragar, moverse y respirar. Se tarda unos 3 minutos.
        </T>
        <Boton titulo="Empezar el cuestionario" icono="play" onPress={() => router.push('/cuestionario?modo=invitado')} />
        <T v="pequeno" suave>Sin cuenta, las respuestas no se guardan.</T>
      </Tarjeta>

      <View style={{ gap: 10 }}>
        <T v="pequeno" suave style={{ textTransform: 'uppercase', marginLeft: 16, letterSpacing: 0.5 }}>Entrar</T>
        <Boton
          titulo="Soy paciente o cuidador/a"
          icono="heart-outline"
          variante="secundario"
          onPress={() => router.push('/login?rol=paciente')}
        />
        <Boton
          titulo="Soy profesional sanitario"
          icono="medkit-outline"
          variante="secundario"
          onPress={() => router.push('/login?rol=profesional')}
        />
      </View>

      <T v="pequeno" suave centrado>
        Herramienta de apoyo. No sustituye la valoración del equipo médico.
      </T>
    </Pantalla>
  );
}
