/**
 * ============================================================================
 *  PERSONALIZACIÓN DE LA APP
 * ============================================================================
 *  Todo lo que cambia el aspecto o los textos principales está aquí.
 *  Cambia los valores y guarda: la app se recarga sola (npx expo start).
 *
 *  Este archivo no importa nada, así se puede usar también en pruebas.
 * ============================================================================
 */

// ---------------------------------------------------------------------------
// 1. NOMBRE, ESLOGAN Y LOGO
// ---------------------------------------------------------------------------
export const APP = {
  nombre: 'Pròxima',
  eslogan: 'Anticipar la sonda y la ventilación en la ELA, visita a visita',
  version: '0.1 · bitsxlaMarató 2026',

  // LOGO
  // null  -> se dibuja el logo vectorial de src/componentes/Logo.js
  //          (cámbialo allí: forma, colores, trazo).
  // Para usar una imagen tuya: guárdala en assets/ y pon, por ejemplo:
  //   logoImagen: require('../../assets/logo.png'),
  // (PNG cuadrado de 512x512 o más, con fondo transparente).
  logoImagen: null,
};

// ---------------------------------------------------------------------------
// 2. COLORES
// ---------------------------------------------------------------------------
// Paleta base inspirada en iOS / One UI. Hay una versión clara y otra oscura;
// la app elige según el ajuste del usuario (Sistema / Claro / Oscuro).
export const COLORES = {
  claro: {
    fondo: '#F2F2F7',       // fondo de las pantallas
    tarjeta: '#FFFFFF',     // fondo de tarjetas y listas
    texto: '#1C1C1E',
    textoSuave: '#6E6E73',  // textos secundarios
    separador: '#E5E5EA',
    campo: '#EFEFF4',       // fondo de los campos de texto
  },
  oscuro: {
    fondo: '#000000',
    tarjeta: '#1C1C1E',
    texto: '#F5F5F7',
    textoSuave: '#98989F',
    separador: '#38383A',
    campo: '#2C2C2E',
  },
  // Semáforo del riesgo (igual en claro y oscuro)
  semaforo: {
    bajo: '#34C759',     // verde
    vigilar: '#FF9F0A',  // ámbar
    actuar: '#FF453A',   // rojo
  },
  peligro: '#FF3B30',    // botón de emergencia y borrar
  cita: '#FF9F0A',       // puntos de citas en el calendario
};

// Color de acento: botones, pestaña activa, gráficas.
// El usuario puede elegir uno de estos en "Cuenta". Añade o cambia los que quieras.
export const ACENTOS = {
  teal: '#14A3A8',
  azul: '#0A84FF',
  indigo: '#5E5CE6',
  morado: '#AF52DE',
  grafito: '#636366',
};
export const ACENTO_POR_DEFECTO = 'teal';

// ---------------------------------------------------------------------------
// 3. TIPOGRAFÍA
// ---------------------------------------------------------------------------
// familia: undefined -> fuente del sistema (San Francisco en iOS/Mac,
//          Roboto en Android). Es lo que da el aire Apple/Samsung.
//
// Para usar una fuente propia (por ejemplo Inter):
//   1. Copia los .ttf en assets/fonts/
//   2. Rellena "archivos":  archivos: { Inter: require('../../assets/fonts/Inter-Regular.ttf'),
//                                       'Inter-Bold': require('../../assets/fonts/Inter-Bold.ttf') }
//   3. Pon familia: 'Inter' y familiaNegrita: 'Inter-Bold'
export const FUENTES = {
  familia: undefined,
  familiaNegrita: undefined,
  archivos: {},
  // Tamaños (puntos). Los de iOS: título grande 34, cuerpo 17.
  tamanos: {
    tituloGrande: 34,
    titulo: 22,
    subtitulo: 17,
    cuerpo: 16,
    pequeno: 13,
    numeroGrande: 40,
  },
};

// ---------------------------------------------------------------------------
// 4. FORMAS Y ESPACIOS
// ---------------------------------------------------------------------------
export const FORMAS = {
  radio: 16,         // esquinas de tarjetas
  radioPequeno: 10,  // esquinas de botones pequeños y campos
  espacio: 16,       // margen general
};

// ---------------------------------------------------------------------------
// 5. EMERGENCIAS
// ---------------------------------------------------------------------------
// De momento NO es un número real. Mientras esReal sea false, el botón
// solo muestra un aviso y no llama a nadie.
export const EMERGENCIA = {
  etiqueta: 'Llamar a emergencias',
  numero: '000 000 000',
  esReal: false,
};

// ---------------------------------------------------------------------------
// 6. RECORDATORIO SEMANAL
// ---------------------------------------------------------------------------
// Día: 1 = lunes ... 7 = domingo. El paciente puede cambiarlo en "Cuenta".
export const RECORDATORIO = {
  diaPorDefecto: 1,
  hora: 10,
  minuto: 0,
};

// ---------------------------------------------------------------------------
// 7. MODELO ELA (umbrales de los mensajes y del semáforo)
// ---------------------------------------------------------------------------
// Los coeficientes del modelo están en src/modelo/coeficientes.json
// (sustituidlos por los que salgan del programa de estadística).
export const MODELO = {
  horizonteMeses: 6,
  riesgoBajo: 0.2,        // por debajo: verde, "sin riesgo a corto plazo"
  riesgoAlto: 0.5,        // por encima: rojo
  diferenciaMinima: 0.1,  // diferencia para decir cuál llegará antes
  umbralFvc: 50,          // % del predicho (criterio de VNI)
  umbralPesoPerdido: 10,  // % de peso perdido (criterio de sonda)

  // Riesgo de SONDA con el modelo ordinal de Noah (src/modelo/modelo_q3.json):
  // probabilidad de que la pregunta 3 baje a <= 1 dentro de horizonteMeses.
  // false -> se usa la regresión logística de coeficientes.json.
  usarModeloQ3: true,
  // Días de la curva "probabilidad de sonda" en la ficha del paciente
  horizontesCurvaDias: [15, 30, 60, 90, 120, 150, 180, 240, 300, 365],
};

// ---------------------------------------------------------------------------
// 8. SERVIDOR DEL PROGRAMA ESTADÍSTICO
// ---------------------------------------------------------------------------
// url:
//   'auto' -> la app busca sola el ordenador donde corre "npx expo start"
//             (sirve para navegador, simulador y móvil en la misma wifi).
//   Si 'auto' no funciona (por ejemplo, con --tunnel), pon la IP a mano:
//             'http://192.168.1.23:8000'   (en Mac: ipconfig getifaddr en0)
//   El servidor de Python tiene que estar en ese mismo ordenador, puerto 8000.
// usarEjemplo: true -> el botón Analizar no se conecta; usa src/datos/ejemploAnalisis.json.
// compartirPacientes: true -> los pacientes de prueba (BETA-xxx) y sus
//   cuestionarios se guardan en el servidor y se ven desde cualquier dispositivo.
export const SERVIDOR = {
  url: 'auto',
  puerto: 8000,
  ruta: '/analizar',
  usarEjemplo: false,
  compartirPacientes: true,
  tiempoMaximoMs: 10000,
  segundosActualizar: 8,   // cada cuánto se actualiza la lista del médico
};

// ---------------------------------------------------------------------------
// 9. CUENTAS DE PRUEBA (solo demo, no hay servidor)
// ---------------------------------------------------------------------------
export const CUENTAS_DEMO = {
  profesional: { email: 'medico@demo.cat', contrasena: 'demo1234', nombre: 'Dra. Demo' },
  paciente: { codigo: 'ELA-001', pin: '1234' },
};
