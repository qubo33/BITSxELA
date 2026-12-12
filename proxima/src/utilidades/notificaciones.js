/**
 * Recordatorio semanal con notificaciones locales del móvil.
 * Se programa en el propio dispositivo (no hace falta servidor).
 *
 * En el navegador (versión ordenador) no hay notificaciones del sistema:
 * allí el aviso aparece en la pantalla de inicio y en el calendario.
 */

import { Platform } from 'react-native';
import * as Notifications from 'expo-notifications';

let configurado = false;

function configurar() {
  if (configurado) return;
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldShowAlert: true, // versiones antiguas de expo-notifications
      shouldPlaySound: false,
      shouldSetBadge: false,
    }),
  });
  configurado = true;
}

/**
 * dia: 1 = lunes ... 7 = domingo. activo = false cancela el recordatorio.
 * Devuelve true si se ha programado.
 */
export async function programarRecordatorio({ dia, hora, minuto, activo }) {
  if (Platform.OS === 'web') return false;
  try {
    configurar();
    await Notifications.cancelAllScheduledNotificationsAsync();
    if (!activo) return false;

    const permiso = await Notifications.requestPermissionsAsync();
    if (!permiso.granted) return false;

    // En expo-notifications: 1 = domingo, 2 = lunes ... 7 = sábado
    const weekday = dia === 7 ? 1 : dia + 1;
    const tipoSemanal = Notifications.SchedulableTriggerInputTypes?.WEEKLY;

    await Notifications.scheduleNotificationAsync({
      content: {
        title: 'Cuestionario semanal',
        body: 'Toca rellenar el cuestionario de esta semana. Son unos 3 minutos.',
      },
      trigger: tipoSemanal
        ? { type: tipoSemanal, weekday, hour: hora, minute: minuto }
        : { weekday, hour: hora, minute: minuto, repeats: true },
    });
    return true;
  } catch (error) {
    console.warn('No se ha podido programar el recordatorio:', error);
    return false;
  }
}
