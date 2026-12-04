import { useEffect, useState } from 'react';
import { useMap } from 'react-leaflet';
import 'maplibre-gl/dist/maplibre-gl.css';
import { setWorkerUrl } from 'maplibre-gl';
// El "worker" de MapLibre (dibuja el mapa en segundo plano) empaquetado por Vite.
// Sin esto el mapa queda en blanco: "Worker failed to load".
import urlWorker from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url';
import { maplibreGL } from '@maplibre/maplibre-gl-leaflet';
import { MAPA } from '../../welcome/fondo/colores';
import { ponerCapasBolivia, ponerSuperficie, ponerPuntos } from './capasBolivia';

setWorkerUrl(urlWorker);

const SIN_PUNTOS = { type: 'FeatureCollection', features: [] };

/**
 * MAPA BASE vectorial claro y gris (OpenFreeMap "Positron", datos de OpenStreetMap).
 * Gratis y sin clave de API; los países vecinos se ven en gris con sus nombres.
 * Encima (ver capasBolivia.js): la superficie de riesgo, los puntos de datos,
 * los límites de departamentos y la frontera de Bolivia.
 */
export default function MapaBase({ contorno, departamentos, superficie, puntos, verPuntos }) {
  const map = useMap();
  const [mapa, setMapa] = useState(null);

  useEffect(() => {
    const capa = maplibreGL({ style: MAPA.estiloBase, interactive: false }).addTo(map);
    const gl = capa.getMaplibreMap();
    const listo = () => setMapa(gl);
    if (gl.isStyleLoaded()) listo();
    gl.on('style.load', listo);
    return () => { gl.off('style.load', listo); capa.remove(); setMapa(null); };
  }, [map]);

  useEffect(() => {
    if (mapa && contorno && departamentos) ponerCapasBolivia(mapa, contorno, departamentos);
  }, [mapa, contorno, departamentos]);

  useEffect(() => {
    if (mapa) ponerSuperficie(mapa, superficie);
  }, [mapa, superficie]);

  useEffect(() => {
    if (mapa) ponerPuntos(mapa, puntos || SIN_PUNTOS, verPuntos);
  }, [mapa, puntos, verPuntos]);

  return null;
}
