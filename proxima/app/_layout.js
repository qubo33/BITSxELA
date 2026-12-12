/**
 * Raíz de la app: estado global, tema y navegación.
 * Rutas (carpeta app/):
 *   /               bienvenida (cuestionario + elegir cómo entrar)
 *   /login          inicio de sesión (profesional o paciente/cuidador)
 *   /cuestionario   ALSFRS-R (sin cuenta, semanal o visita en consulta)
 *   (paciente)/     inicio, calendario, diario, tendencia, cuenta
 *   (profesional)/  panel, análisis, ajustes, paciente/[id]
 */

import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { FUENTES } from '../src/config/personalizar';
import { AppProvider } from '../src/datos/AppContext';
import { useTema } from '../src/tema/useTema';

function Navegacion() {
  const { c, oscuro } = useTema();
  return (
    <>
      <StatusBar style={oscuro ? 'light' : 'dark'} />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: c.fondo } }}>
        <Stack.Screen name="index" />
        <Stack.Screen name="login" />
        <Stack.Screen name="cuestionario" options={{ presentation: 'modal' }} />
        <Stack.Screen name="(paciente)" />
        <Stack.Screen name="(profesional)" />
      </Stack>
    </>
  );
}

export default function Raiz() {
  // Fuentes propias (opcional): se cargan las que haya en FUENTES.archivos
  const [fuentesListas] = useFonts(FUENTES.archivos);
  if (!fuentesListas && Object.keys(FUENTES.archivos).length) return null;

  return (
    <SafeAreaProvider>
      <AppProvider>
        <Navegacion />
      </AppProvider>
    </SafeAreaProvider>
  );
}
