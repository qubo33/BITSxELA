/**
 * Componentes básicos con estética iOS / One UI: títulos grandes,
 * listas agrupadas en tarjetas, botones redondeados y controles segmentados.
 * Todos usan el tema (claro/oscuro) y lo que hay en personalizar.js.
 */

import { Ionicons } from '@expo/vector-icons';
import { Pressable, ScrollView, Switch, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useTema } from '../tema/useTema';

// --- Texto ------------------------------------------------------------------

const VARIANTES = {
  tituloGrande: { size: 'tituloGrande', peso: '700' },
  titulo: { size: 'titulo', peso: '700' },
  subtitulo: { size: 'subtitulo', peso: '600' },
  cuerpo: { size: 'cuerpo', peso: '400' },
  negrita: { size: 'cuerpo', peso: '600' },
  pequeno: { size: 'pequeno', peso: '400' },
  numero: { size: 'numeroGrande', peso: '700' },
};

export function T({ v = 'cuerpo', suave, color, centrado, style, children, ...props }) {
  const { c, f } = useTema();
  const variante = VARIANTES[v] ?? VARIANTES.cuerpo;
  const negrita = variante.peso !== '400';
  return (
    <Text
      style={[{
        color: color ?? (suave ? c.textoSuave : c.texto),
        fontSize: f.tamanos[variante.size],
        fontWeight: variante.peso,
        fontFamily: negrita ? (f.familiaNegrita ?? f.familia) : f.familia,
        textAlign: centrado ? 'center' : undefined,
        fontVariant: v === 'numero' ? ['tabular-nums'] : undefined,
        letterSpacing: v === 'tituloGrande' ? 0.3 : undefined,
      }, style]}
      {...props}
    >
      {children}
    </Text>
  );
}

// --- Pantalla ---------------------------------------------------------------

/** Pantalla con título grande al estilo iOS. */
export function Pantalla({ titulo, subtitulo, derecha, izquierda, children, scroll = true }) {
  const { c, r } = useTema();
  const Contenedor = scroll ? ScrollView : View;
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: c.fondo }} edges={['top', 'left', 'right']}>
      <Contenedor
        style={{ flex: 1 }}
        contentContainerStyle={scroll ? { padding: r.espacio, paddingBottom: 48, gap: 20 } : undefined}
        keyboardShouldPersistTaps="handled"
      >
        {(titulo || izquierda) && (
          <View style={{ gap: 4 }}>
            {izquierda}
            <View style={{ flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between' }}>
              {titulo ? <T v="tituloGrande" style={{ flex: 1 }}>{titulo}</T> : <View />}
              {derecha}
            </View>
            {subtitulo ? <T suave>{subtitulo}</T> : null}
          </View>
        )}
        {children}
      </Contenedor>
    </SafeAreaView>
  );
}

// --- Tarjetas y listas --------------------------------------------------------

export function Tarjeta({ children, style, onPress }) {
  const { c, r } = useTema();
  const estilo = [{ backgroundColor: c.tarjeta, borderRadius: r.radio, padding: r.espacio, gap: 10 }, style];
  if (!onPress) return <View style={estilo}>{children}</View>;
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [estilo, { opacity: pressed ? 0.7 : 1 }]}>
      {children}
    </Pressable>
  );
}

/** Grupo de filas con título pequeño encima (como en Ajustes de iOS). */
export function Seccion({ titulo, pie, children }) {
  const { c, r } = useTema();
  return (
    <View style={{ gap: 6 }}>
      {titulo ? (
        <T v="pequeno" suave style={{ textTransform: 'uppercase', marginLeft: r.espacio, letterSpacing: 0.5 }}>
          {titulo}
        </T>
      ) : null}
      <View style={{ backgroundColor: c.tarjeta, borderRadius: r.radio, overflow: 'hidden' }}>{children}</View>
      {pie ? <T v="pequeno" suave style={{ marginHorizontal: r.espacio }}>{pie}</T> : null}
    </View>
  );
}

export function Fila({ icono, colorIcono, titulo, detalle, derecha, onPress, ultimo, chevron }) {
  const { c, r } = useTema();
  const contenido = (
    <View style={{ flexDirection: 'row', alignItems: 'center', paddingLeft: r.espacio, minHeight: 50 }}>
      {icono ? (
        <View style={{
          width: 30, height: 30, borderRadius: 8, marginRight: 12,
          backgroundColor: colorIcono ?? c.acento, alignItems: 'center', justifyContent: 'center',
        }}>
          <Ionicons name={icono} size={18} color="#FFFFFF" />
        </View>
      ) : null}
      <View style={{
        flex: 1, flexDirection: 'row', alignItems: 'center', paddingVertical: 12, paddingRight: r.espacio,
        borderBottomWidth: ultimo ? 0 : 0.5, borderBottomColor: c.separador, gap: 8,
      }}>
        <View style={{ flex: 1, gap: 2 }}>
          <T>{titulo}</T>
          {detalle ? <T v="pequeno" suave>{detalle}</T> : null}
        </View>
        {derecha}
        {(chevron ?? !!onPress) ? <Ionicons name="chevron-forward" size={18} color={c.textoSuave} /> : null}
      </View>
    </View>
  );
  if (!onPress) return contenido;
  return (
    <Pressable onPress={onPress} style={({ pressed }) => ({ backgroundColor: pressed ? c.separador : 'transparent' })}>
      {contenido}
    </Pressable>
  );
}

export function FilaInterruptor({ titulo, detalle, valor, onCambio, ultimo }) {
  const { c } = useTema();
  return (
    <Fila
      titulo={titulo} detalle={detalle} ultimo={ultimo} chevron={false}
      derecha={<Switch value={valor} onValueChange={onCambio} trackColor={{ true: c.acento }} />}
    />
  );
}

// --- Botones y campos ---------------------------------------------------------

export function Boton({ titulo, onPress, variante = 'primario', icono, desactivado, style }) {
  const { c, r } = useTema();
  const colores = {
    primario: { fondo: c.acento, texto: '#FFFFFF' },
    secundario: { fondo: c.campo, texto: c.acento },
    peligro: { fondo: c.peligro, texto: '#FFFFFF' },
    texto: { fondo: 'transparent', texto: c.acento },
  }[variante];
  return (
    <Pressable
      onPress={onPress}
      disabled={desactivado}
      style={({ pressed }) => [{
        backgroundColor: colores.fondo, borderRadius: r.radioPequeno + 4, minHeight: 50,
        paddingHorizontal: 18, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
        opacity: desactivado ? 0.4 : pressed ? 0.75 : 1,
      }, style]}
    >
      {icono ? <Ionicons name={icono} size={20} color={colores.texto} /> : null}
      <T v="negrita" color={colores.texto}>{titulo}</T>
    </Pressable>
  );
}

export function Campo({ etiqueta, style, ...props }) {
  const { c, r, f } = useTema();
  return (
    <View style={{ gap: 6 }}>
      {etiqueta ? <T v="pequeno" suave>{etiqueta}</T> : null}
      <TextInput
        placeholderTextColor={c.textoSuave}
        style={[{
          backgroundColor: c.campo, color: c.texto, borderRadius: r.radioPequeno,
          paddingHorizontal: 14, paddingVertical: 12, fontSize: f.tamanos.cuerpo, fontFamily: f.familia,
        }, style]}
        {...props}
      />
    </View>
  );
}

/** Control segmentado (como el de iOS). opciones: [{ valor, etiqueta }] */
export function Segmentado({ opciones, valor, onCambio }) {
  const { c, oscuro } = useTema();
  return (
    <View style={{ flexDirection: 'row', backgroundColor: c.campo, borderRadius: 10, padding: 3 }}>
      {opciones.map((o) => {
        const activo = o.valor === valor;
        return (
          <Pressable
            key={String(o.valor)}
            onPress={() => onCambio(o.valor)}
            style={{
              flex: 1, paddingVertical: 8, borderRadius: 8, alignItems: 'center',
              backgroundColor: activo ? (oscuro ? '#636366' : '#FFFFFF') : 'transparent',
              shadowColor: '#000', shadowOpacity: activo ? 0.08 : 0, shadowRadius: 4, shadowOffset: { width: 0, height: 1 },
            }}
          >
            <T v={activo ? 'negrita' : 'cuerpo'} style={{ fontSize: 14 }}>{o.etiqueta}</T>
          </Pressable>
        );
      })}
    </View>
  );
}

export function Chip({ texto, activo, onPress, color }) {
  const { c } = useTema();
  const base = color ?? c.acento;
  return (
    <Pressable
      onPress={onPress}
      style={{
        paddingHorizontal: 12, paddingVertical: 7, borderRadius: 999,
        backgroundColor: activo ? base : c.campo,
      }}
    >
      <T v="pequeno" color={activo ? '#FFFFFF' : c.texto} style={{ fontWeight: '600' }}>{texto}</T>
    </Pressable>
  );
}

/** Etiqueta de color para el semáforo de riesgo. */
export function Pastilla({ texto, color }) {
  return (
    <View style={{ backgroundColor: `${color}22`, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999 }}>
      <T v="pequeno" color={color} style={{ fontWeight: '700' }}>{texto}</T>
    </View>
  );
}

export function BarraProgreso({ valor }) {
  const { c } = useTema();
  return (
    <View style={{ height: 6, borderRadius: 3, backgroundColor: c.campo, overflow: 'hidden' }}>
      <View style={{ width: `${Math.round(valor * 100)}%`, height: '100%', backgroundColor: c.acento, borderRadius: 3 }} />
    </View>
  );
}

/** Botón "‹ Atrás" para las pantallas sin cabecera. */
export function Atras({ texto = 'Atrás', onPress }) {
  const { c } = useTema();
  return (
    <Pressable onPress={onPress} hitSlop={10} style={{ flexDirection: 'row', alignItems: 'center', marginLeft: -6 }}>
      <Ionicons name="chevron-back" size={24} color={c.acento} />
      <T color={c.acento}>{texto}</T>
    </Pressable>
  );
}
