import { useEffect, useState } from 'react';
import { useMap } from 'react-leaflet';
import 'maplibre-gl/dist/maplibre-gl.css';
import { setWorkerUrl } from 'maplibre-gl';
// El "worker" de MapLibre (dibuja el mapa en segundo plano) empaquetado por Vite.
// Sin esto el mapa queda en blanco: "Worker failed to load".
import urlWorker from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url';
import { maplibreGL } from '@maplibre/maplibre-gl-leaflet';
import { MAPA } from '../../welcome/fondo/colores';
import { aplicarEstiloGoogle, ponerFronteraBolivia } from './estiloGoogle';

setWorkerUrl(urlWorker);

/**
 * MAPA BASE vectorial (OpenFreeMap, datos de OpenStreetMap) con estilo blanco tipo Google Maps.
 * Gratis y sin clave de API. Muestra países, ciudades, ríos y, al acercarse,
 * calles, casas y edificios. Encima dibuja la frontera de Bolivia (prop `bolivia`).
 */
export default function MapaBase({ bolivia }) {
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
    if (mapa) ponerFronteraBolivia(mapa, MAPA.frontera, bolivia);
  }, [mapa, bolivia]);

  return null;
}
