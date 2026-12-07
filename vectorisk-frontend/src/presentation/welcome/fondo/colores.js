/**
 * PALETA DE COLORES — ESPACIO AZUL
 * Este es el ÚNICO lugar donde se cambian los colores del fondo y de las letras.
 * Los usan SpaceGL.jsx (animación), NebulaCanvas.jsx (respaldo 2D) y todo el CSS
 * mediante las variables --espacio-* y --texto-*.
 *
 * Colores de TODO el sistema: azul noche, azul eléctrico, blanco, dorado y negro.
 * Sobre el espacio: letras blancas, títulos dorados y dorado al estar encima.
 * Sobre fondo blanco: todas las letras y títulos en azul noche.
 * Donde se escribe información (campos): negro.
 * Gris: uno solo, blanco hueso super clarito (fondos suaves, líneas, fondo del mapa).
 * Mapa: base gris clara (Positron) y Bolivia como superficie de calor/frío.
 */
const AZUL_NOCHE = '#060B26';
const AZUL_ELECTRICO = '#1440B8';
const BLANCO = '#FFFFFF';
const DORADO = '#E6C35C';
const NEGRO = '#000000';
const GRIS_CENIZA = '#FAF8F2'; // el ÚNICO gris del sistema: blanco hueso super clarito
const ROJO_SUAVE = '#E07A7A';  // solo para marcar campos obligatorios vacíos al guardar

export const ESPACIO = {
  // ---- Fondo ----
  base: AZUL_NOCHE,          // fondo general
  medio: AZUL_NOCHE,         // centro del degradado
  nebulosaA: AZUL_ELECTRICO, // nubes brillantes
  nebulosaB: AZUL_NOCHE,     // borde de las nubes
  aurora: AZUL_ELECTRICO,    // velo suave que ondula
  estrellaA: BLANCO,         // estrellas
  estrellaB: BLANCO,
  borde: 'rgba(20, 64, 184, 0.40)', // azul eléctrico transparente
  brilloNebulosa: 0.30, // 0 = sin nubes, 1 = nubes muy marcadas
  brilloAurora: 0.0,    // 0 = sin aurora

  // ---- Letras ----
  texto: BLANCO,        // todas las letras e iconos
  textoAcento: DORADO,  // al estar encima (hover) y la sección activa
  textoSuave: BLANCO,   // mensajes secundarios
  oscuro: AZUL_NOCHE,   // textos y bordes sobre fondo blanco (formularios, mapa)
  tituloSobreBlanco: AZUL_NOCHE, // títulos sobre fondo blanco
  textoEscrito: NEGRO,           // lo que se escribe en campos (inputs, textos, selects)
};

/** Colores del MAPA de Bolivia (Leaflet/MapLibre necesitan colores directos, no variables CSS) */
export const MAPA = {
  // Mapa base claro en grises: OpenFreeMap "Positron" (gratis, sin clave, con los países vecinos)
  estiloBase: 'https://tiles.openfreemap.org/styles/positron',
  etiqueta: AZUL_NOCHE,        // nombres de países, departamentos y ciudades
  haloEtiqueta: BLANCO,        // contorno de esos nombres, para leerlos sobre el color
  // Superficie de riesgo, de frío (bajo) a caliente (alto): azul, celeste, amarillo claro, naranja, rojo
  calor: ['#2C7BB6', '#ABD9E9', '#FFFFBF', '#FDAE61', '#D7191C'],
  opacidadCalor: 0.75,         // 0 = invisible, 1 = tapa por completo el mapa base
  // Departamentos sin registros de la enfermedad (/explorar-enfermedades): velo gris sobre el mapa base
  sinRegistro: AZUL_NOCHE,
  opacidadSinRegistro: 0.1,
};



/** '#RRGGBB' -> [r, g, b] de 0 a 255 */
export const hexARgb = (hex) => {
  const n = parseInt(hex.replace('#', ''), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};

/** '#RRGGBB' -> [r, g, b] de 0 a 1 (para WebGL) */
export const hexAVec = (hex) => hexARgb(hex).map((v) => v / 255);

// Círculo del NIVEL DE RIESGO (/explorar-enfermedades): los mismos colores de la escala del mapa
const [CALOR_AZUL, , CALOR_AMARILLO, CALOR_NARANJA, CALOR_ROJO] = MAPA.calor;
export const COLOR_RIESGO = {
  BAJO: CALOR_AZUL,
  MEDIO: CALOR_AMARILLO,
  ALTO: CALOR_NARANJA,
  'MUY ALTO': CALOR_ROJO,
  SIN_REGISTROS: `rgba(${hexARgb(AZUL_NOCHE).join(', ')}, 0.3)`, // gris: azul noche transparente
};

// Variables CSS para que todos los estilos usen los mismos colores
if (typeof document !== 'undefined') {
  const raiz = document.documentElement.style;
  raiz.setProperty('--espacio-base', ESPACIO.base);
  raiz.setProperty('--espacio-medio', ESPACIO.medio);
  raiz.setProperty('--espacio-borde', ESPACIO.borde);
  raiz.setProperty('--espacio-oscuro', ESPACIO.oscuro);
  raiz.setProperty('--espacio-oscuro-rgb', hexARgb(ESPACIO.oscuro).join(', '));
  raiz.setProperty(
    '--espacio-degradado',
    `linear-gradient(135deg, ${ESPACIO.base} 0%, ${ESPACIO.medio} 50%, ${ESPACIO.base} 100%)`
  );
  raiz.setProperty('--texto-claro', ESPACIO.texto);
  raiz.setProperty('--texto-acento', ESPACIO.textoAcento);
  raiz.setProperty('--texto-acento-rgb', hexARgb(ESPACIO.textoAcento).join(', '));
  raiz.setProperty('--texto-suave', ESPACIO.textoSuave);
  // Los 4 colores del sistema, para cualquier pantalla
  raiz.setProperty('--azul-noche', AZUL_NOCHE);
  raiz.setProperty('--azul-noche-rgb', hexARgb(AZUL_NOCHE).join(', '));
  raiz.setProperty('--azul-electrico', AZUL_ELECTRICO);
  raiz.setProperty('--azul-electrico-rgb', hexARgb(AZUL_ELECTRICO).join(', '));
  raiz.setProperty('--blanco', BLANCO);
  raiz.setProperty('--dorado', DORADO);
  raiz.setProperty('--titulo-sobre-blanco', ESPACIO.tituloSobreBlanco);
  raiz.setProperty('--texto-escrito', ESPACIO.textoEscrito);
  raiz.setProperty('--mapa-agua', GRIS_CENIZA);
  raiz.setProperty('--gris-ceniza', GRIS_CENIZA);
  raiz.setProperty('--rojo-suave', ROJO_SUAVE);
}
