/**
 * Tema actual (claro u oscuro) con los colores, fuentes y formas de
 * src/config/personalizar.js. Uso en cualquier pantalla:
 *
 *   const { c, f, r, oscuro } = useTema();
 *   <View style={{ backgroundColor: c.tarjeta }} />
 */

import { useMemo } from 'react';
import { Platform, useColorScheme } from 'react-native';

import { ACENTOS, ACENTO_POR_DEFECTO, COLORES, FORMAS, FUENTES } from '../config/personalizar';
import { useApp } from '../datos/AppContext';

export function useTema() {
  const { ajustes } = useApp();
  const sistema = useColorScheme();

  return useMemo(() => {
    const oscuro = ajustes.modo === 'oscuro' || (ajustes.modo === 'sistema' && sistema === 'dark');
    const base = oscuro ? COLORES.oscuro : COLORES.claro;
    return {
      oscuro,
      c: {
        ...base,
        acento: ACENTOS[ajustes.acento] ?? ACENTOS[ACENTO_POR_DEFECTO],
        semaforo: COLORES.semaforo,
        peligro: COLORES.peligro,
        cita: COLORES.cita,
      },
      f: {
        ...FUENTES,
        numeros: Platform.select({ ios: 'Menlo', android: 'monospace', default: 'monospace' }),
      },
      r: FORMAS,
    };
  }, [ajustes.modo, ajustes.acento, sistema]);
}
