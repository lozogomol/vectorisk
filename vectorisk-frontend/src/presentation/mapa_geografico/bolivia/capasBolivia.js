/**
 * CAPAS PROPIAS DE BOLIVIA sobre el mapa base gris (OpenFreeMap "Positron").
 *
 * Orden de abajo hacia arriba:
 *   mapa base (países vecinos en gris) → SUPERFICIE DE RIESGO (imagen) → puntos de datos
 *   → límites de departamentos (blancos) → frontera de Bolivia (oscura) → nombres del mapa
 * Los nombres quedan encima del color para que se lean.
 */
import { MAPA } from '../../welcome/fondo/colores';

const CAPA_SUPERFICIE = 'riesgo_superficie';
const CAPA_PUNTOS = 'riesgo_puntos';

/** Primera capa de nombres del mapa base: todo lo nuestro va debajo */
const primeraCapaDeTexto = (mapa) => (mapa.getStyle()?.layers || []).find((c) => c.type === 'symbol')?.id;

const fuente = (mapa, id, data) => {
  const f = mapa.getSource(id);
  if (f) f.setData(data);
  else mapa.addSource(id, { type: 'geojson', data });
};

/** Límites de departamentos y frontera */
export function ponerCapasBolivia(mapa, contorno, departamentos) {
  fuente(mapa, 'bolivia_departamentos', departamentos);
  fuente(mapa, 'bolivia', contorno);
  const debajoDe = primeraCapaDeTexto(mapa);

  if (!mapa.getLayer('limites_departamentos')) {
    mapa.addLayer({
      id: 'limites_departamentos',
      type: 'line',
      source: 'bolivia_departamentos',
      layout: { 'line-join': 'round', 'line-cap': 'round' },
      paint: {
        'line-color': MAPA.departamentos,
        'line-opacity': MAPA.opacidadDepartamentos,
        'line-width': ['interpolate', ['linear'], ['zoom'], 4, 0.8, 7, 1.2, 11, 1.8],
      },
    }, debajoDe);
  }
  if (!mapa.getLayer('frontera_bolivia')) {
    mapa.addLayer({
      id: 'frontera_bolivia',
      type: 'line',
      source: 'bolivia',
      layout: { 'line-join': 'round', 'line-cap': 'round' },
      paint: {
        'line-color': MAPA.frontera,
        'line-width': ['interpolate', ['linear'], ['zoom'], 4, 1.8, 7, 2.6, 11, 3.4],
      },
    }, debajoDe);
  }
}

/** Superficie de riesgo: imagen ya recortada a Bolivia (ver superficieRiesgo.js). null = quitarla */
export function ponerSuperficie(mapa, superficie) {
  const f = mapa.getSource(CAPA_SUPERFICIE);
  if (!superficie) {
    if (mapa.getLayer(CAPA_SUPERFICIE)) mapa.setLayoutProperty(CAPA_SUPERFICIE, 'visibility', 'none');
    return;
  }
  if (f) {
    f.updateImage({ url: superficie.url, coordinates: superficie.esquinas });
  } else {
    mapa.addSource(CAPA_SUPERFICIE, { type: 'image', url: superficie.url, coordinates: superficie.esquinas });
  }
  if (!mapa.getLayer(CAPA_SUPERFICIE)) {
    // debajo de los límites (si ya existen) o de los nombres
    const debajoDe = mapa.getLayer('limites_departamentos') ? 'limites_departamentos' : primeraCapaDeTexto(mapa);
    mapa.addLayer({
      id: CAPA_SUPERFICIE,
      type: 'raster',
      source: CAPA_SUPERFICIE,
      paint: { 'raster-opacity': MAPA.opacidadCalor, 'raster-resampling': 'linear', 'raster-fade-duration': 0 },
    }, debajoDe);
  }
  mapa.setLayoutProperty(CAPA_SUPERFICIE, 'visibility', 'visible');
}

/** Puntos originales de los datos. `puntos`: FeatureCollection de Point con la propiedad `peso` (0 a 1) */
export function ponerPuntos(mapa, puntos, visibles) {
  fuente(mapa, 'riesgo', puntos);
  if (!mapa.getLayer(CAPA_PUNTOS)) {
    const debajoDe = mapa.getLayer('limites_departamentos') ? 'limites_departamentos' : primeraCapaDeTexto(mapa);
    const [c0, c1, c2, c3, c4] = MAPA.calor;
    mapa.addLayer({
      id: CAPA_PUNTOS,
      type: 'circle',
      source: 'riesgo',
      paint: {
        'circle-radius': ['interpolate', ['linear'], ['zoom'], 4, 3.5, 7, 5.5, 11, 8],
        'circle-color': [
          'interpolate', ['linear'], ['coalesce', ['get', 'peso'], 0],
          0, c0, 0.25, c1, 0.5, c2, 0.75, c3, 1, c4,
        ],
        'circle-stroke-color': MAPA.frontera,
        'circle-stroke-width': 1.2,
      },
    }, debajoDe);
  }
  mapa.setLayoutProperty(CAPA_PUNTOS, 'visibility', visibles ? 'visible' : 'none');
}
