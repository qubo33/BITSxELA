/**
 * LOGO de la app.
 *
 * Por defecto se dibuja en vectorial: un cuadrado redondeado con una
 * trayectoria que baja y un tramo discontinuo que "anticipa" lo que viene.
 * Para cambiarlo:
 *   - Colores: el fondo usa el color de acento del tema.
 *   - Forma: edita los trazos <Path> de abajo.
 *   - Imagen propia: pon logoImagen en src/config/personalizar.js.
 */

import { Image, View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';

import { APP } from '../config/personalizar';
import { useTema } from '../tema/useTema';

export function Logo({ tamano = 72 }) {
  const { c } = useTema();

  if (APP.logoImagen) {
    return <Image source={APP.logoImagen} style={{ width: tamano, height: tamano, borderRadius: tamano * 0.23 }} />;
  }

  return (
    <View style={{
      width: tamano, height: tamano, borderRadius: tamano * 0.23, backgroundColor: c.acento,
      alignItems: 'center', justifyContent: 'center',
      shadowColor: c.acento, shadowOpacity: 0.35, shadowRadius: 12, shadowOffset: { width: 0, height: 6 },
    }}>
      <Svg width={tamano * 0.7} height={tamano * 0.7} viewBox="0 0 100 100">
        {/* Trayectoria observada */}
        <Path d="M10 30 L32 36 L50 48 L62 58" stroke="#FFFFFF" strokeWidth={8}
          strokeLinecap="round" strokeLinejoin="round" fill="none" />
        {/* Tramo anticipado (discontinuo) */}
        <Path d="M62 58 L76 70 L90 78" stroke="#FFFFFF" strokeOpacity={0.75} strokeWidth={8}
          strokeLinecap="round" strokeDasharray="1 13" fill="none" />
        <Circle cx={62} cy={58} r={9} fill="#FFFFFF" />
      </Svg>
    </View>
  );
}
