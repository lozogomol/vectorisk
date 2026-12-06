import { useEffect, useState } from 'react';
import { useMap } from 'react-leaflet';
import L from 'leaflet';
import 'maplibre-gl/dist/maplibre-gl.css';
import { setWorkerUrl } from 'maplibre-gl';
// El "worker" de MapLibre (dibuja el mapa en segundo plano) empaquetado por Vite.
// Sin esto el mapa queda en blanco: "Worker failed to load".
import urlWorker from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url';
import { maplibreGL } from '@maplibre/maplibre-gl-leaflet';
import { MAPA } from '../../welcome/fondo/colores';
import { ajustarEtiquetas, ponerGrises, ponerSuperficie } from './capasBolivia';

setWorkerUrl(urlWorker);

/**
 * MAPA BASE vectorial claro y gris (OpenFreeMap "Positron", datos de OpenStreetMap).
 * Gratis y sin clave de API; los países vecinos se ven en gris con sus nombres.
 * Solo muestra nombres de países, departamentos y ciudades importantes, y debajo de
 * ellos la superficie de riesgo (ver capasBolivia.js).
 * Opcionales (mapas fijos): `grises` = departamentos sin calor; `alListo(gl)` = recibe el mapa MapLibre.
 */
export default function MapaBase({ superficie, grises, alListo }) {
  const map = useMap();
  const [mapa, setMapa] = useState(null);

  useEffect(() => {
    const capa = maplibreGL({ style: MAPA.estiloBase, interactive: false });
    // El complemento deja llamadas pendientes (throttle de "move", fin de transición) que llegan
    // después de quitar la capa y usan un mapa ya destruido ("Cannot read properties of null").
    // Se ignoran cuando la capa ya no está.
    let quitada = false;
    ['_update', '_transformGL', '_transitionEnd', '_resize', '_pinchZoom', '_animateZoom', '_zoomStart', '_zoomEnd'].forEach((nombre) => {
      const original = capa[nombre];
      if (typeof original !== 'function') return;
      capa[nombre] = function protegido(...args) {
        if (quitada || !this._map || !this._glMap) return undefined;
        return original.apply(this, args);
      };
    });
    capa._throttledUpdate = L.Util.throttle(capa._update, capa.options.updateInterval, capa);
    capa.addTo(map);
    const gl = capa.getMaplibreMap();
    const listo = () => { if (!quitada) { ajustarEtiquetas(gl); setMapa(gl); } };
    if (gl.isStyleLoaded()) listo();
    gl.on('style.load', listo);
    return () => { quitada = true; gl.off('style.load', listo); capa.remove(); setMapa(null); };
  }, [map]);

  useEffect(() => {
    if (mapa) ponerSuperficie(mapa, superficie);
  }, [mapa, superficie]);

  useEffect(() => {
    if (mapa && grises !== undefined) ponerGrises(mapa, grises);
  }, [mapa, grises]);

  useEffect(() => {
    if (mapa && alListo) alListo(mapa);
  }, [mapa, alListo]);

  return null;
}
