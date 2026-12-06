/**
 * CAPAS PROPIAS DE BOLIVIA sobre el mapa base gris (OpenFreeMap "Positron").
 *
 * Orden de abajo hacia arriba:
 *   mapa base (países vecinos en gris) → SUPERFICIE DE RIESGO (imagen) → nombres del mapa
 * Los nombres quedan encima del color para que se lean.
 */
import { MAPA } from '../../welcome/fondo/colores';

const CAPA_SUPERFICIE = 'riesgo_superficie';
const CAPA_GRISES = 'departamentos_grises';

// ---- Nombres que se muestran ----
// Capas de nombres de Positron que se quedan: países, departamentos/estados y ciudades.
// Todas las demás (pueblos, barrios, ríos, calles, POIs, aeropuertos...) se ocultan.
const CAPAS_NOMBRES = /^label_(country_\d|state|city|city_capital)$/;
// Ciudades: solo capitales (país = 2, departamento/estado = 4) y estas ciudades grandes
const CIUDADES_GRANDES = ['El Alto'];
const FILTRO_CIUDADES = ['all',
  ['==', ['get', 'class'], 'city'],
  ['any',
    ['in', ['coalesce', ['get', 'capital'], 0], ['literal', [2, 3, 4]]],
    ['in', ['coalesce', ['get', 'name'], ''], ['literal', CIUDADES_GRANDES]],
  ],
];
// Nombres en español: países y ciudades con su nombre en español; departamentos/estados con su
// nombre local ("La Paz", no "Departamento de La Paz" ni "Department of ...")
const NOMBRE_ES = ['coalesce', ['get', 'name:es'], ['get', 'name']];
const NOMBRE_LOCAL = ['get', 'name'];
// Límites del mapa base que sobran: los de departamentos/estados (los de países se dejan)
const LIMITES_OCULTOS = /^boundary_3$/;

/** Primera capa de nombres del mapa base: la superficie va debajo */
const primeraCapaDeTexto = (mapa) => (mapa.getStyle()?.layers || []).find((c) => c.type === 'symbol')?.id;

/** Deja solo los nombres importantes, legibles sobre el color (contorno blanco) */
export function ajustarEtiquetas(mapa) {
  for (const capa of mapa.getStyle()?.layers || []) {
    if (LIMITES_OCULTOS.test(capa.id)) {
      mapa.setLayoutProperty(capa.id, 'visibility', 'none');
      continue;
    }
    if (capa.type !== 'symbol') continue;
    if (!CAPAS_NOMBRES.test(capa.id)) {
      mapa.setLayoutProperty(capa.id, 'visibility', 'none');
      continue;
    }
    if (capa.id === 'label_city') mapa.setFilter(capa.id, FILTRO_CIUDADES);
    mapa.setLayoutProperty(capa.id, 'text-field', capa.id === 'label_state' ? NOMBRE_LOCAL : NOMBRE_ES);
    mapa.setPaintProperty(capa.id, 'text-color', MAPA.etiqueta);
    mapa.setPaintProperty(capa.id, 'text-halo-color', MAPA.haloEtiqueta);
    mapa.setPaintProperty(capa.id, 'text-halo-width', 1.8);
    mapa.setPaintProperty(capa.id, 'text-halo-blur', 0.5);
  }
}

// Si llega una imagen nueva mientras la anterior aún se carga, MapLibre cancela la anterior
// a medio decodificar ("The source image could not be decoded"). Por eso la nueva espera
// a que termine la que está en curso; si llegan varias, solo se usa la última.
const pendientes = new WeakMap();
function actualizarImagen(mapa, fuente, superficie) {
  const aplicar = (s) => fuente.updateImage({ url: s.url, coordinates: s.esquinas });
  if (fuente.loaded()) {
    aplicar(superficie);
    return;
  }
  const yaEsperando = pendientes.has(mapa);
  pendientes.set(mapa, superficie);
  if (yaEsperando) return;
  const alCargar = (e) => {
    if (e.sourceId !== CAPA_SUPERFICIE || !fuente.loaded()) return;
    mapa.off('sourcedata', alCargar);
    const ultima = pendientes.get(mapa);
    pendientes.delete(mapa);
    aplicar(ultima);
  };
  mapa.on('sourcedata', alCargar);
}

/** Superficie de riesgo: imagen ya recortada a Bolivia (ver superficieRiesgo.js). null = quitarla */
export function ponerSuperficie(mapa, superficie) {
  if (!superficie) {
    if (mapa.getLayer(CAPA_SUPERFICIE)) mapa.setLayoutProperty(CAPA_SUPERFICIE, 'visibility', 'none');
    return;
  }
  const fuente = mapa.getSource(CAPA_SUPERFICIE);
  if (fuente) actualizarImagen(mapa, fuente, superficie);
  else mapa.addSource(CAPA_SUPERFICIE, { type: 'image', url: superficie.url, coordinates: superficie.esquinas });

  if (!mapa.getLayer(CAPA_SUPERFICIE)) {
    mapa.addLayer({
      id: CAPA_SUPERFICIE,
      type: 'raster',
      source: CAPA_SUPERFICIE,
      paint: { 'raster-opacity': MAPA.opacidadCalor, 'raster-resampling': 'linear', 'raster-fade-duration': 0 },
    }, primeraCapaDeTexto(mapa));
  }
  mapa.setLayoutProperty(CAPA_SUPERFICIE, 'visibility', 'visible');
}

/**
 * Velo gris (zonas sin calor), debajo de la superficie de calor y de los nombres. Solo la usan
 * los mapas fijos (/explorar-enfermedades); /bolivia no la llama. `grises`: FeatureCollection o null = quitarla.
 */
export function ponerGrises(mapa, grises) {
  const datos = grises || { type: 'FeatureCollection', features: [] };
  const fuente = mapa.getSource(CAPA_GRISES);
  if (fuente) fuente.setData(datos);
  else mapa.addSource(CAPA_GRISES, { type: 'geojson', data: datos });
  if (!mapa.getLayer(CAPA_GRISES)) {
    mapa.addLayer({
      id: CAPA_GRISES,
      type: 'fill',
      source: CAPA_GRISES,
      paint: { 'fill-color': MAPA.sinRegistro, 'fill-opacity': MAPA.opacidadSinRegistro, 'fill-antialias': true },
    }, mapa.getLayer(CAPA_SUPERFICIE) ? CAPA_SUPERFICIE : primeraCapaDeTexto(mapa));
  }
}
