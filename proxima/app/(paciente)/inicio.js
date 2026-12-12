/**
 * Inicio del paciente/cuidador: estado del cuestionario semanal,
 * avisos, próxima visita y botón de emergencia.
 */

import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Alert, Linking, Platform, View } from 'react-native';

import { Boton, Fila, Pantalla, Seccion, T, Tarjeta } from '../../src/componentes/ui';
import { EMERGENCIA } from '../../src/config/personalizar';
import { useApp } from '../../src/datos/AppContext';
import { proximaCita } from '../../src/datos/demo';
import { useTema } from '../../src/tema/useTema';
import { calcularAvisos } from '../../src/utilidades/avisos';
import { fechaCorta, fechaLarga, hora } from '../../src/utilidades/fechas';

function llamarEmergencias() {
  const aviso = (titulo, texto) => (Platform.OS === 'web' ? window.alert(`${titulo}\n\n${texto}`) : Alert.alert(titulo, texto));

  if (!EMERGENCIA.esReal) {
    aviso('Número de prueba', `En la demo no se llama a nadie (${EMERGENCIA.numero}). En una emergencia real, llama al 112.`);
    return;
  }
  const llamar = () => Linking.openURL(`tel:${EMERGENCIA.numero.replace(/\s/g, '')}`);
  if (Platform.OS === 'web') return llamar();
  Alert.alert(EMERGENCIA.etiqueta, `¿Llamar al ${EMERGENCIA.numero}?`, [
    { text: 'Cancelar', style: 'cancel' },
    { text: 'Llamar', onPress: llamar },
  ]);
}

export default function Inicio() {
  const { sesion, ajustes, registros, reenviarPendientes } = useApp();
  const [reenviando, setReenviando] = useState(false);
  const pendientes = registros.filter((r) => r.enviado === false).length;

  // Al abrir Inicio, intenta enviar lo que se quedó sin enviar
  useEffect(() => {
    if (sesion.remoto) reenviarPendientes();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const reenviar = async () => {
    setReenviando(true);
    await reenviarPendientes();
    setReenviando(false);
  };
  const { c } = useTema();
  const cita = proximaCita();
  const avisos = calcularAvisos({ registros, ajustes, cita });
  const pendiente = avisos.find((a) => a.id === 'semana-pendiente');
  const nombre = ajustes.nombreVisible || sesion.nombre;

  const colorAviso = (tipo) => ({ ok: c.semaforo.bajo, pendiente: c.semaforo.vigilar, cita: c.cita }[tipo] ?? c.acento);

  return (
    <Pantalla
      titulo={sesion.subrol === 'cuidador' ? 'Hola' : `Hola, ${nombre}`}
      subtitulo={sesion.subrol === 'cuidador' ? `Cuidando de ${sesion.nombre} · ${fechaLarga(new Date())}` : fechaLarga(new Date())}
    >
      {pendientes > 0 ? (
        <Tarjeta style={{ borderWidth: 1.5, borderColor: c.semaforo.vigilar }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            <Ionicons name="cloud-offline" size={24} color={c.semaforo.vigilar} />
            <T v="negrita" style={{ flex: 1 }}>
              {pendientes === 1 ? '1 cuestionario sin enviar' : `${pendientes} cuestionarios sin enviar`}
            </T>
          </View>
          <T v="pequeno" suave>No había conexión con el servidor cuando se rellenó.</T>
          <Boton titulo={reenviando ? 'Enviando…' : 'Reintentar envío'} variante="secundario" onPress={reenviar} desactivado={reenviando} />
        </Tarjeta>
      ) : null}

      {pendiente ? (
        <Tarjeta style={{ backgroundColor: c.acento }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            <Ionicons name="clipboard" size={26} color="#FFFFFF" />
            <T v="subtitulo" color="#FFFFFF" style={{ flex: 1 }}>Cuestionario de esta semana</T>
          </View>
          <T color="#FFFFFFDD">12 preguntas y el peso. Unos 3 minutos.</T>
          <Boton
            titulo="Rellenar ahora" variante="secundario" style={{ backgroundColor: '#FFFFFF' }}
            onPress={() => router.push('/cuestionario?modo=semanal')}
          />
        </Tarjeta>
      ) : null}

      <Seccion titulo="Avisos">
        {avisos.map((a, i) => (
          <Fila
            key={a.id}
            icono={a.icono}
            colorIcono={colorAviso(a.tipo)}
            titulo={a.titulo}
            detalle={a.texto}
            ultimo={i === avisos.length - 1}
            onPress={a.accion === 'cuestionario' ? () => router.push('/cuestionario?modo=semanal') : undefined}
          />
        ))}
      </Seccion>

      <Seccion titulo="Próxima visita">
        <Fila
          icono="medkit" colorIcono={c.cita}
          titulo={`${fechaCorta(cita.fecha)} · ${hora(cita.fecha)}`}
          detalle={cita.lugar}
          onPress={() => router.push('/calendario')}
          ultimo
        />
      </Seccion>

      <Seccion titulo="Accesos rápidos">
        <Fila icono="book" titulo="Escribir en el diario" onPress={() => router.push('/diario')} />
        <Fila icono="trending-up" titulo="Ver cómo voy" onPress={() => router.push('/tendencia')} />
        <Fila icono="clipboard" titulo="Hacer el cuestionario otra vez" onPress={() => router.push('/cuestionario?modo=semanal')} ultimo />
      </Seccion>

      <Boton titulo={`${EMERGENCIA.etiqueta} · ${EMERGENCIA.numero}`} icono="call" variante="peligro" onPress={llamarEmergencias} />
      {!EMERGENCIA.esReal ? (
        <T v="pequeno" suave centrado>Número de prueba. En una emergencia real, llama al 112.</T>
      ) : null}
    </Pantalla>
  );
}
