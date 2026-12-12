/**
 * Pestañas de la vista paciente/cuidador.
 * Si no hay sesión de paciente, vuelve a la bienvenida.
 */

import { Ionicons } from '@expo/vector-icons';
import { Redirect, Tabs } from 'expo-router';

import { useApp } from '../../src/datos/AppContext';
import { useTema } from '../../src/tema/useTema';

export default function PestanasPaciente() {
  const { cargando, sesion } = useApp();
  const { c } = useTema();

  if (cargando) return null;
  if (sesion?.rol !== 'paciente') return <Redirect href="/" />;

  const icono = (nombre) => ({ color, size }) => <Ionicons name={nombre} color={color} size={size} />;

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: c.acento,
        tabBarInactiveTintColor: c.textoSuave,
        tabBarStyle: { backgroundColor: c.tarjeta, borderTopColor: c.separador },
        sceneStyle: { backgroundColor: c.fondo },
      }}
    >
      <Tabs.Screen name="inicio" options={{ title: 'Inicio', tabBarIcon: icono('home') }} />
      <Tabs.Screen name="calendario" options={{ title: 'Calendario', tabBarIcon: icono('calendar') }} />
      <Tabs.Screen name="diario" options={{ title: 'Diario', tabBarIcon: icono('book') }} />
      <Tabs.Screen name="tendencia" options={{ title: 'Tendencia', tabBarIcon: icono('trending-up') }} />
      <Tabs.Screen name="cuenta" options={{ title: 'Cuenta', tabBarIcon: icono('person-circle') }} />
    </Tabs>
  );
}
