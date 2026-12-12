/**
 * Inicio de sesión. Dos métodos distintos:
 *   - Profesional: correo + contraseña.
 *   - Paciente o cuidador/a: código de paciente (lo da el hospital) + PIN de 4 cifras.
 * DEMO: las cuentas válidas están en CUENTAS_DEMO (src/config/personalizar.js).
 */

import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, View } from 'react-native';

import { Logo } from '../src/componentes/Logo';
import { Atras, Boton, Campo, Pantalla, Segmentado, T, Tarjeta } from '../src/componentes/ui';
import { CUENTAS_DEMO } from '../src/config/personalizar';
import { useApp } from '../src/datos/AppContext';
import { useTema } from '../src/tema/useTema';

export default function Login() {
  const { rol } = useLocalSearchParams();
  const esProfesional = rol === 'profesional';
  const { iniciarProfesional, iniciarPaciente } = useApp();
  const { c } = useTema();

  const [email, setEmail] = useState('');
  const [contrasena, setContrasena] = useState('');
  const [codigo, setCodigo] = useState('');
  const [pin, setPin] = useState('');
  const [subrol, setSubrol] = useState('paciente');
  const [error, setError] = useState('');
  const [entrando, setEntrando] = useState(false);

  const entrar = async () => {
    setEntrando(true);
    setError('');
    const resultado = esProfesional
      ? iniciarProfesional(email, contrasena)
      : await iniciarPaciente(codigo, pin, subrol);
    setEntrando(false);
    if (!resultado.ok) return setError(resultado.error);
    router.replace(esProfesional ? '/panel' : '/inicio');
  };

  const rellenarDemo = () => {
    if (esProfesional) {
      setEmail(CUENTAS_DEMO.profesional.email);
      setContrasena(CUENTAS_DEMO.profesional.contrasena);
    } else {
      setCodigo(CUENTAS_DEMO.paciente.codigo);
      setPin(CUENTAS_DEMO.paciente.pin);
    }
    setError('');
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Pantalla
        izquierda={<Atras onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} />}
        titulo={esProfesional ? 'Acceso profesional' : 'Acceso paciente'}
        subtitulo={esProfesional
          ? 'Con tu correo del centro.'
          : 'Con el código que te ha dado el hospital y tu PIN.'}
      >
        <View style={{ alignItems: 'center' }}>
          <Logo tamano={56} />
        </View>

        <Tarjeta style={{ gap: 14 }}>
          {esProfesional ? (
            <>
              <Campo
                etiqueta="Correo electrónico" value={email} onChangeText={setEmail}
                placeholder="nombre@hospital.cat" autoCapitalize="none" keyboardType="email-address"
                autoComplete="email" textContentType="username"
              />
              <Campo
                etiqueta="Contraseña" value={contrasena} onChangeText={setContrasena}
                secureTextEntry textContentType="password" onSubmitEditing={entrar}
              />
            </>
          ) : (
            <>
              <View style={{ gap: 6 }}>
                <T v="pequeno" suave>¿Quién usa la app?</T>
                <Segmentado
                  valor={subrol}
                  onCambio={setSubrol}
                  opciones={[
                    { valor: 'paciente', etiqueta: 'Paciente' },
                    { valor: 'cuidador', etiqueta: 'Cuidador/a' },
                  ]}
                />
              </View>
              <Campo
                etiqueta="Código de paciente" value={codigo} onChangeText={setCodigo}
                placeholder="ELA-000" autoCapitalize="characters"
              />
              <Campo
                etiqueta="PIN (4 cifras)" value={pin} onChangeText={(t) => setPin(t.replace(/\D/g, '').slice(0, 4))}
                keyboardType="number-pad" secureTextEntry maxLength={4} onSubmitEditing={entrar}
              />
            </>
          )}

          {error ? <T color={c.peligro}>{error}</T> : null}
          <Boton titulo={entrando ? 'Entrando…' : 'Entrar'} onPress={entrar} desactivado={entrando} />
        </Tarjeta>

        <Tarjeta>
          <T v="negrita">Cuenta de prueba</T>
          <T v="pequeno" suave>
            {esProfesional
              ? `${CUENTAS_DEMO.profesional.email} · ${CUENTAS_DEMO.profesional.contrasena}`
              : `Código ${CUENTAS_DEMO.paciente.codigo} · PIN ${CUENTAS_DEMO.paciente.pin}`}
          </T>
          <Boton titulo="Rellenar con la cuenta de prueba" variante="texto" onPress={rellenarDemo} />
          {!esProfesional ? (
            <T v="pequeno" suave>
              Pacientes de prueba creados por el médico: usa el código BETA-… y el PIN que aparecen en su ficha.
            </T>
          ) : null}
        </Tarjeta>
      </Pantalla>
    </KeyboardAvoidingView>
  );
}
