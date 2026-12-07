import { forwardRef, useCallback, useEffect, useImperativeHandle, useRef } from 'react';
import { MapContainer, useMap } from 'react-leaflet';

import Spinner from '../../../shared/Spinner';
import MapaBase from './MapaBase';
import { LIMITES_BOLIVIA } from './superficieBolivia';
import './bolivia.css';

const MARGEN = 8; // píxeles alrededor de Bolivia

/** Mantiene Bolivia centrada y entera en el contenedor, también al cambiar de tamaño */
function EncuadreFijo() {
  const map = useMap();
  useEffect(() => {
    const encuadrar = () => {
      // Al salir de la página (o si el marco está oculto) el contenedor queda en 0×0 o fuera del
      // documento: encuadrar ahí da un zoom inválido y MapLibre falla ("reading '0'"). Se espera.
      const el = map.getContainer();
      if (!el?.isConnected || !el.clientWidth || !el.clientHeight) return;
      map.invalidateSize({ animate: false });
      map.fitBounds(LIMITES_BOLIVIA, { padding: [MARGEN, MARGEN], animate: false });
    };
    encuadrar();
    const observador = new ResizeObserver(encuadrar);
    observador.observe(map.getContainer());
    return () => observador.disconnect();
  }, [map]);
  return null;
}

/**
 * MAPA DE CALOR FIJO DE BOLIVIA: el mismo mapa de /bolivia (mapa base gris + superficie de
 * calor y frío, ver MapaBase y superficieBolivia.js), pero solo para mirar: centrado en Bolivia,
 * sin zoom, sin arrastre, sin clics, sin barra de información y sin botones.
 *
 * Props: superficie (imagen de calor o null), grises (departamentos sin calor, FeatureCollection),
 * cargando (muestra el spinner). Con ref: capturar() → Promise con el mapa como imagen PNG (PDF).
 */
const MapaCalorFijo = forwardRef(function MapaCalorFijo({ superficie, grises = null, cargando = false, className = '' }, ref) {
  const contenedor = useRef(null);
  const glRef = useRef(null);
  const alListo = useCallback((gl) => { glRef.current = gl; }, []);

  // Transición suave cuando cambian los datos (por ejemplo, al cambiar de enfermedad)
  useEffect(() => {
    const el = contenedor.current?.querySelector('.leaflet-container');
    if (!el || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
    el.animate([{ opacity: 0.35 }, { opacity: 1 }], { duration: 550, easing: 'ease-out' });
  }, [superficie, grises]);

  useImperativeHandle(ref, () => ({
    // Copia el lienzo de MapLibre justo después de dibujarse (el búfer sigue válido en ese momento)
    capturar: () => new Promise((resolver) => {
      const gl = glRef.current;
      if (!gl) { resolver(null); return; }
      gl.once('render', () => {
        try { resolver(gl.getCanvas().toDataURL('image/png')); } catch { resolver(null); }
      });
      gl.triggerRepaint();
    }),
  }), []);

  return (
    <div ref={contenedor} className={`mapa-calor-fijo ${className}`}>
      <MapContainer
        bounds={LIMITES_BOLIVIA}
        boundsOptions={{ padding: [MARGEN, MARGEN] }}
        zoomSnap={0}
        dragging={false}
        touchZoom={false}
        doubleClickZoom={false}
        scrollWheelZoom={false}
        boxZoom={false}
        keyboard={false}
        zoomControl={false}
        attributionControl={false}
        style={{ width: '100%', height: '100%' }}
      >
        <MapaBase superficie={superficie} grises={grises} alListo={alListo} />
        <EncuadreFijo />
      </MapContainer>
      {/* mismo spinner dorado de la app mientras llegan los datos */}
      {cargando && <Spinner capa claro />}
    </div>
  );
});

export default MapaCalorFijo;
