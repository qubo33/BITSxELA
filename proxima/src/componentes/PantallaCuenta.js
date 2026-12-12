/**
 * Pantalla "Cuenta" compartida por paciente/cuidador y profesional:
 * nombre, apariencia (sistema/claro/oscuro), color, recordatorio y salir.
 */

import { router } from 'expo-router';
import { Alert, Platform, Pressable, View } from 'react-native';

import { ACENTOS, APP, RECORDATORIO } from '../config/personalizar';
import { useApp } from '../datos/AppContext';
import { useTema } from '../tema/useTema';
import { DIAS, DIAS_CORTOS } from '../utilidades/fechas';
import { Logo } from './Logo';
import { Boton, Campo, Fila, FilaInterruptor, Pantalla, Seccion, Segmentado, T, Tarjeta } from './ui';

function confirmar(titulo, texto, accion) {
  if (Platform.OS === 'web') {
    if (window.confirm(`${titulo}\n\n${texto}`)) accion();
    return;
  }
  Alert.alert(titulo, texto, [
    { text: 'Cancelar', style: 'cancel' },
    { text: 'Aceptar', style: 'destructive', onPress: accion },
  ]);
}

export function PantallaCuenta() {
  const { sesion, ajustes, cambiarAjustes, cerrarSesion, borrarTodo } = useApp();
  const { c } = useTema();
  const esPaciente = sesion?.rol === 'paciente';

  const rol = esPaciente
    ? (sesion.subrol === 'cuidador' ? `Cuidador/a de ${sesion.nombre}` : 'Paciente')
    : 'Profesional sanitario';

  const salir = () => confirmar('Cerrar sesión', '¿Seguro que quieres salir?', () => {
    cerrarSesion();
    router.replace('/');
  });

  return (
    <Pantalla titulo="Cuenta">
      <Tarjeta style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
        <View style={{
          width: 56, height: 56, borderRadius: 28, backgroundColor: c.acento,
          alignItems: 'center', justifyContent: 'center',
        }}>
          <T v="titulo" color="#FFFFFF">{(ajustes.nombreVisible || sesion?.nombre || '?').charAt(0).toUpperCase()}</T>
        </View>
        <View style={{ flex: 1 }}>
          <T v="subtitulo">{ajustes.nombreVisible || sesion?.nombre}</T>
          <T suave>{rol}</T>
          {esPaciente ? <T v="pequeno" suave>Código {sesion.pacienteId}</T> : <T v="pequeno" suave>{sesion?.email}</T>}
        </View>
      </Tarjeta>

      <Seccion titulo="Perfil">
        <View style={{ padding: 16 }}>
          <Campo
            etiqueta="Nombre que se muestra"
            placeholder={sesion?.nombre}
            value={ajustes.nombreVisible}
            onChangeText={(t) => cambiarAjustes({ nombreVisible: t })}
          />
        </View>
      </Seccion>

      <Seccion titulo="Apariencia">
        <View style={{ padding: 16, gap: 16 }}>
          <Segmentado
            valor={ajustes.modo}
            onCambio={(modo) => cambiarAjustes({ modo })}
            opciones={[
              { valor: 'sistema', etiqueta: 'Sistema' },
              { valor: 'claro', etiqueta: 'Claro' },
              { valor: 'oscuro', etiqueta: 'Oscuro' },
            ]}
          />
          <View style={{ gap: 8 }}>
            <T v="pequeno" suave>Color de la app</T>
            <View style={{ flexDirection: 'row', gap: 14 }}>
              {Object.entries(ACENTOS).map(([nombre, color]) => (
                <Pressable
                  key={nombre}
                  onPress={() => cambiarAjustes({ acento: nombre })}
                  accessibilityLabel={`Color ${nombre}`}
                  style={{
                    width: 34, height: 34, borderRadius: 17, backgroundColor: color,
                    borderWidth: ajustes.acento === nombre ? 3 : 0, borderColor: c.texto,
                  }}
                />
              ))}
            </View>
          </View>
        </View>
      </Seccion>

      {esPaciente ? (
        <Seccion
          titulo="Recordatorio semanal"
          pie={`Te avisaremos cada ${DIAS[ajustes.recordatorioDia - 1]} a las ${RECORDATORIO.hora}:${String(RECORDATORIO.minuto).padStart(2, '0')} si falta el cuestionario.`}
        >
          <FilaInterruptor
            titulo="Avisos"
            valor={ajustes.recordatorioActivo}
            onCambio={(v) => cambiarAjustes({ recordatorioActivo: v })}
          />
          <View style={{ padding: 16 }}>
            <Segmentado
              valor={ajustes.recordatorioDia}
              onCambio={(d) => cambiarAjustes({ recordatorioDia: d })}
              opciones={DIAS_CORTOS.map((d, i) => ({ valor: i + 1, etiqueta: d }))}
            />
          </View>
        </Seccion>
      ) : null}

      <Seccion titulo="Sobre la app">
        <Fila titulo={APP.nombre} detalle={APP.version} chevron={false} />
        <Fila
          titulo="Herramienta de apoyo"
          detalle="No sustituye la valoración del equipo médico. Datos de demostración."
          chevron={false}
          ultimo
        />
      </Seccion>

      <View style={{ gap: 10 }}>
        <Boton titulo="Cerrar sesión" variante="secundario" onPress={salir} />
        <Boton
          titulo="Borrar datos de este dispositivo"
          variante="texto"
          onPress={() => confirmar('Borrar datos', 'Se borrarán la sesión, los registros y el diario guardados en este dispositivo.', async () => {
            await borrarTodo();
            router.replace('/');
          })}
        />
      </View>

      <View style={{ alignItems: 'center', gap: 6, opacity: 0.6 }}>
        <Logo tamano={36} />
        <T v="pequeno" suave>{APP.nombre}</T>
      </View>
    </Pantalla>
  );
}
