/**
 * CAPAS PROPIAS DE BOLIVIA sobre el mapa base de MapLibre.
 *
 * Orden de abajo hacia arriba:
 *   mapa base → calor / puntos → nombres del mapa → MÁSCARA BLANCA → límites de departamentos → frontera
 * La máscara es un rectángulo del mundo con un hueco con la forma de Bolivia: tapa los
 * países vecinos, sus nombres, el océano y también el calor que se saldría del país.
 */
import { MAPA, hexARgb } from '../../welcome/fondo/colores';

const rgba = (hex, a) => `rgba(${hexARgb(hex).join(', ')}, ${a})`;
const [VERDE, AMARILLO, NARANJA, ROJO, ROJO_INTENSO] = MAPA.calor;

const CAPA_CALOR = 'riesgo_calor';
const CAPA_PUNTOS = 'riesgo_puntos';

/** Área con signo de un anillo [lng, lat] (positiva = antihorario) */
const areaConSigno = (anillo) => {
  let s = 0;
  for (let i = 0, j = anillo.length - 1; i < anillo.length; j = i++) {
    s += (anillo[j][0] - anillo[i][0]) * (anillo[j][1] + anillo[i][1]);
  }
  return s / 2;
};

/** Polígono del mundo con el hueco de Bolivia (los anillos deben girar en sentidos opuestos) */
const mascaraMundo = (contorno) => {
  const mundo = [[-180, -85], [180, -85], [180, 85], [-180, 85], [-180, -85]];
  const huecos = contorno.features.map((f) => {
    const anillo = f.geometry.coordinates[0];
    return Math.sign(areaConSigno(anillo)) === Math.sign(areaConSigno(mundo)) ? [...anillo].reverse() : anillo;
  });
  return { type: 'Feature', properties: {}, geometry: { type: 'Polygon', coordinates: [mundo, ...huecos] } };
};

/** Primera capa de nombres del mapa base: el calor va debajo, para que los nombres se lean */
const primeraCapaDeTexto = (mapa) => (mapa.getStyle()?.layers || []).find((c) => c.type === 'symbol')?.id;

const fuente = (mapa, id, data) => {
  const f = mapa.getSource(id);
  if (f) f.setData(data);
  else mapa.addSource(id, { type: 'geojson', data });
};

/** Máscara blanca, límites de departamentos y frontera (siempre encima de todo) */
export function ponerCapasBolivia(mapa, contorno, departamentos) {
  fuente(mapa, 'bolivia_mascara', mascaraMundo(contorno));
  fuente(mapa, 'bolivia_departamentos', departamentos);
  fuente(mapa, 'bolivia', contorno);

  const capasBase = (mapa.getStyle()?.layers || []).filter((c) => !c.id.startsWith('riesgo_'));

  // Los límites de países y regiones del mapa base sobran: dibujamos los nuestros
  capasBase
    .filter((c) => /^boundary_/.test(c.id))
    .forEach((c) => mapa.setLayoutProperty(c.id, 'visibility', 'none'));

  // Solo nombres de lugares que están dentro de Bolivia: si el texto de un país vecino
  // (p. ej. Corumbá) entra en Bolivia, la máscara no alcanza a taparlo
  const dentro = ['within', contorno.features[0].geometry];
  capasBase
    .filter((c) => c.type === 'symbol')
    .forEach((c) => {
      const filtro = mapa.getFilter(c.id);
      mapa.setFilter(c.id, filtro ? ['all', filtro, dentro] : dentro);
    });

  if (!mapa.getLayer('fuera_de_bolivia')) {
    mapa.addLayer({
      id: 'fuera_de_bolivia',
      type: 'fill',
      source: 'bolivia_mascara',
      paint: { 'fill-color': MAPA.fuera, 'fill-opacity': 1, 'fill-antialias': false },
    });
  }
  if (!mapa.getLayer('limites_departamentos')) {
    mapa.addLayer({
      id: 'limites_departamentos',
      type: 'line',
      source: 'bolivia_departamentos',
      layout: { 'line-join': 'round', 'line-cap': 'round' },
      paint: {
        'line-color': MAPA.departamentos,
        'line-opacity': 0.35,
        'line-width': ['interpolate', ['linear'], ['zoom'], 3, 0.6, 7, 1, 11, 1.6],
      },
    });
  }
  if (!mapa.getLayer('frontera_bolivia')) {
    mapa.addLayer({
      id: 'frontera_bolivia',
      type: 'line',
      source: 'bolivia',
      layout: { 'line-join': 'round', 'line-cap': 'round' },
      paint: {
        'line-color': MAPA.frontera,
        'line-width': ['interpolate', ['linear'], ['zoom'], 3, 1.4, 7, 2, 11, 2.8],
      },
    });
  }
}

/** Mapa de calor y puntos de riesgo. `puntos`: FeatureCollection de Point con la propiedad `peso` (0 a 1) */
export function ponerCalor(mapa, puntos) {
  fuente(mapa, 'riesgo', puntos);
  const debajoDe = primeraCapaDeTexto(mapa);

  if (!mapa.getLayer(CAPA_CALOR)) {
    mapa.addLayer({
      id: CAPA_CALOR,
      type: 'heatmap',
      source: 'riesgo',
      paint: {
        'heatmap-weight': ['coalesce', ['get', 'peso'], 0],
        // al acercarse cada punto pesa más, para que el calor no se diluya
        'heatmap-intensity': ['interpolate', ['linear'], ['zoom'], 3, 0.9, 7, 1.6, 11, 2.6],
        'heatmap-radius': ['interpolate', ['linear'], ['zoom'], 3, 16, 6, 30, 9, 48, 12, 70],
        'heatmap-opacity': 0.85,
        'heatmap-color': [
          'interpolate', ['linear'], ['heatmap-density'],
          0, rgba(VERDE, 0),
          0.1, rgba(VERDE, 0.45),
          0.3, rgba(AMARILLO, 0.75),
          0.55, rgba(NARANJA, 0.85),
          0.8, rgba(ROJO, 0.9),
          1, rgba(ROJO_INTENSO, 0.95),
        ],
      },
    }, debajoDe);
  }

  if (!mapa.getLayer(CAPA_PUNTOS)) {
    mapa.addLayer({
      id: CAPA_PUNTOS,
      type: 'circle',
      source: 'riesgo',
      layout: { visibility: 'none' },
      paint: {
        'circle-radius': ['interpolate', ['linear'], ['zoom'], 3, 3.5, 7, 6, 11, 9],
        'circle-color': [
          'interpolate', ['linear'], ['coalesce', ['get', 'peso'], 0],
          0, VERDE, 0.3, AMARILLO, 0.55, NARANJA, 0.8, ROJO, 1, ROJO_INTENSO,
        ],
        'circle-opacity': 0.9,
        'circle-stroke-color': MAPA.fuera,
        'circle-stroke-width': 1.2,
      },
    }, debajoDe);
  }
}

/** 'calor' o 'puntos' */
export function mostrarModo(mapa, modo) {
  if (mapa.getLayer(CAPA_CALOR)) mapa.setLayoutProperty(CAPA_CALOR, 'visibility', modo === 'calor' ? 'visible' : 'none');
  if (mapa.getLayer(CAPA_PUNTOS)) mapa.setLayoutProperty(CAPA_PUNTOS, 'visibility', modo === 'puntos' ? 'visible' : 'none');
}
