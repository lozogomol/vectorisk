import { useEffect } from 'react';
import { MapContainer, useMap } from 'react-leaflet';

import Spinner from '../../../shared/Spinner';
import MapaBase from './MapaBase';
import { LIMITES_BOLIVIA, useSuperficieRiesgo } from './superficieBolivia';
import './bolivia.css';

const MARGEN = 8; // píxeles alrededor de Bolivia

/** Mantiene Bolivia centrada y entera en el contenedor, también al cambiar de tamaño */
function EncuadreFijo() {
  const map = useMap();
  useEffect(() => {
    const encuadrar = () => {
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
 * calor y frío), pero solo para mirar: centrado en Bolivia, sin zoom, sin arrastre, sin clics,
 * sin barra de información y sin botones.
 */
export default function MapaCalorFijo({ className = '' }) {
  // TODO: filtrar por enfermedad (por ahora, los mismos datos que el mapa principal)
  const { superficie, cargando } = useSuperficieRiesgo();

  return (
    <div className={`mapa-calor-fijo ${className}`}>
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
        <MapaBase superficie={superficie} />
        <EncuadreFijo />
      </MapContainer>
      {/* mismo spinner dorado de la app mientras llegan el contorno y las zonas */}
      {cargando && <Spinner capa claro />}
    </div>
  );
}
