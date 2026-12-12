/**
 * Pestañas de la vista profesional.
 * La ficha de cada paciente (paciente/[id]) no sale en la barra de pestañas.
 */

import { Ionicons } from '@expo/vector-icons';
import { Redirect, Tabs } from 'expo-router';

import { useApp } from '../../src/datos/AppContext';
import { useTema } from '../../src/tema/useTema';

export default function PestanasProfesional() {
  const { cargando, sesion } = useApp();
  const { c } = useTema();

  if (cargando) return null;
  if (sesion?.rol !== 'profesional') return <Redirect href="/" />;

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
      <Tabs.Screen name="panel" options={{ title: 'Pacientes', tabBarIcon: icono('people') }} />
      <Tabs.Screen name="analisis" options={{ title: 'Modelo', tabBarIcon: icono('analytics') }} />
      <Tabs.Screen name="ajustes" options={{ title: 'Cuenta', tabBarIcon: icono('person-circle') }} />
      <Tabs.Screen name="paciente/[id]" options={{ href: null }} />
      <Tabs.Screen name="nuevo-paciente" options={{ href: null }} />
    </Tabs>
  );
}
