/**
 * Alta de un paciente de prueba (beta) para la demo.
 * Se guarda en el servidor, que le da un código (BETA-xxx) y un PIN.
 * El paciente entra con ellos desde su propio dispositivo.
 */

import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { Atras, Boton, Campo, Pantalla, Segmentado, T, Tarjeta } from '../../src/componentes/ui';
import { useApp } from '../../src/datos/AppContext';
import { useTema } from '../../src/tema/useTema';

const numero = (t) => (t === '' ? null : Number(String(t).replace(',', '.')));

export default function NuevoPaciente() {
  const { crearPacienteBeta } = useApp();
  const { c } = useTema();

  const [nombre, setNombre] = useState('Paciente beta');
  const [edad, setEdad] = useState('60');
  const [sexo, setSexo] = useState('H');
  const [inicioBulbar, setInicioBulbar] = useState(1);
  const [mesesPrevios, setMesesPrevios] = useState('12');
  const [pesoInicial, setPesoInicial] = useState('70');
  const [fvcInicial, setFvcInicial] = useState('85');

  const [creando, setCreando] = useState(false);
  const [error, setError] = useState('');
  const [creado, setCreado] = useState(null);

  const volver = () => (router.canGoBack() ? router.back() : router.replace('/panel'));

  const crear = async () => {
    setCreando(true);
    setError('');
    try {
      const paciente = await crearPacienteBeta({
        nombre: nombre.trim() || 'Paciente beta',
        edad: numero(edad),
        sexo,
        inicioBulbar,
        mesesPrevios: numero(mesesPrevios),
        pesoInicial: numero(pesoInicial),
        fvcInicial: numero(fvcInicial),
      });
      setCreado(paciente);
    } catch (e) {
      setError(e.message);
    } finally {
      setCreando(false);
    }
  };

  // --- Paciente creado: código y PIN bien grandes para la demo --------------
  if (creado) {
    return (
      <Pantalla izquierda={<Atras texto="Pacientes" onPress={() => router.replace('/panel')} />} titulo="Paciente creado">
        <Tarjeta style={{ alignItems: 'center', gap: 6 }}>
          <T suave>{creado.nombre}</T>
          <T v="pequeno" suave>Código de paciente</T>
          <T v="numero" color={c.acento}>{creado.id}</T>
          <T v="pequeno" suave>PIN</T>
          <T v="numero" style={{ letterSpacing: 8 }}>{creado.pin}</T>
        </Tarjeta>
        <T suave centrado>
          En el otro dispositivo: «Soy paciente o cuidador/a» y entrar con este código y PIN.
        </T>
        <Boton titulo="Ver su ficha" icono="person" onPress={() => router.replace(`/paciente/${creado.id}`)} />
        <Boton titulo="Crear otro" variante="secundario" onPress={() => setCreado(null)} />
      </Pantalla>
    );
  }

  // --- Formulario ------------------------------------------------------------
  return (
    <Pantalla
      izquierda={<Atras texto="Pacientes" onPress={volver} />}
      titulo="Nuevo paciente"
      subtitulo="Paciente de prueba para la demo. Se guarda en el servidor."
    >
      <Tarjeta style={{ gap: 14 }}>
        <Campo etiqueta="Nombre" value={nombre} onChangeText={setNombre} />
        <View style={{ flexDirection: 'row', gap: 12 }}>
          <View style={{ flex: 1 }}>
            <Campo etiqueta="Edad" value={edad} onChangeText={setEdad} keyboardType="number-pad" />
          </View>
          <View style={{ flex: 1, gap: 6 }}>
            <T v="pequeno" suave>Sexo</T>
            <Segmentado valor={sexo} onCambio={setSexo} opciones={[{ valor: 'H', etiqueta: 'H' }, { valor: 'M', etiqueta: 'M' }]} />
          </View>
        </View>
        <View style={{ gap: 6 }}>
          <T v="pequeno" suave>Tipo de inicio</T>
          <Segmentado
            valor={inicioBulbar}
            onCambio={setInicioBulbar}
            opciones={[{ valor: 1, etiqueta: 'Bulbar' }, { valor: 0, etiqueta: 'Espinal' }]}
          />
        </View>
        <Campo etiqueta="Meses desde los primeros síntomas" value={mesesPrevios} onChangeText={setMesesPrevios} keyboardType="number-pad" />
      </Tarjeta>

      <Tarjeta style={{ gap: 14 }}>
        <T v="negrita">Datos iniciales de consulta</T>
        <Campo etiqueta="Peso (kg)" value={pesoInicial} onChangeText={setPesoInicial} keyboardType="decimal-pad" />
        <Campo etiqueta="FVC (% del predicho)" value={fvcInicial} onChangeText={setFvcInicial} keyboardType="decimal-pad" />
        <T v="pequeno" suave>El modelo usa esta FVC hasta que haya una visita nueva.</T>
      </Tarjeta>

      {error ? <T color={c.peligro}>{error}</T> : null}
      <Boton titulo={creando ? 'Creando…' : 'Crear paciente'} icono="person-add" onPress={crear} desactivado={creando} />
    </Pantalla>
  );
}
