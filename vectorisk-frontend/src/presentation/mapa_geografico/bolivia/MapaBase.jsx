import { useEffect, useState } from 'react';
import { useMap } from 'react-leaflet';
import 'maplibre-gl/dist/maplibre-gl.css';
import { setWorkerUrl } from 'maplibre-gl';
// El "worker" de MapLibre (dibuja el mapa en segundo plano) empaquetado por Vite.
// Sin esto el mapa queda en blanco: "Worker failed to load".
import urlWorker from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url';
import { maplibreGL } from '@maplibre/maplibre-gl-leaflet';
import { MAPA } from '../../welcome/fondo/colores';
import { aplicarEstiloGoogle } from './estiloGoogle';
import { ponerCapasBolivia, ponerCalor, mostrarModo } from './capasBolivia';

setWorkerUrl(urlWorker);

const SIN_PUNTOS = { type: 'FeatureCollection', features: [] };

/**
 * MAPA BASE vectorial (OpenFreeMap, datos de OpenStreetMap) con estilo blanco tipo Google Maps.
 * Gratis y sin clave de API. Encima dibuja (ver capasBolivia.js):
 *  - el mapa de calor o los puntos de riesgo (`puntos`, `modo`),
 *  - una máscara blanca que oculta todo lo que está fuera de Bolivia (`contorno`),
 *  - los límites de los departamentos (`departamentos`) y la frontera.
 */
export default function MapaBase({ contorno, departamentos, puntos, modo }) {
  const map = useMap();
  const [mapa, setMapa] = useState(null);

  useEffect(() => {
    const capa = maplibreGL({ style: MAPA.estiloBase, interactive: false }).addTo(map);
    const gl = capa.getMaplibreMap();
    const listo = () => { aplicarEstiloGoogle(gl); setMapa(gl); };
    if (gl.isStyleLoaded()) listo();
    gl.on('style.load', listo);
    return () => { gl.off('style.load', listo); capa.remove(); setMapa(null); };
  }, [map]);

  useEffect(() => {
    if (mapa && contorno && departamentos) ponerCapasBolivia(mapa, contorno, departamentos);
  }, [mapa, contorno, departamentos]);

  useEffect(() => {
    if (!mapa) return;
    ponerCalor(mapa, puntos || SIN_PUNTOS);
    mostrarModo(mapa, modo);
  }, [mapa, puntos, modo]);

  return null;
}
