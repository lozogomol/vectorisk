/**
 * DATOS DEL MAPA DE CALOR DE BOLIVIA, compartidos por /bolivia y por los mapas fijos
 * (por ejemplo el de /explorar-enfermedades): contorno del país, zonas analizadas por el
 * backend y la superficie de riesgo calculada a partir de ellas (ver superficieRiesgo.js).
 */
import { useCallback, useEffect, useMemo, useState } from 'react';
import L from 'leaflet';
import booleanPointInPolygon from '@turf/boolean-point-in-polygon';

import { API_URL } from '../../../shared/config';
import { crearGrilla, calcularSuperficie } from './superficieRiesgo';

// ---- Encuadre ----
// Rectángulo que contiene a Bolivia (sur-oeste, nor-este)
export const LIMITES_BOLIVIA = L.latLngBounds([-22.92, -69.65], [-9.66, -57.45]);
// Zona que cubre la grilla de la superficie de riesgo [oeste, sur, este, norte] (un poco más que Bolivia)
export const LIMITES_GRILLA = [-69.9, -23.2, -57.2, -9.4];

// Solo el contorno exterior del país: sin los huecos (lago Poopó, salar de Coipasa)
// ni las islitas sueltas; se queda con la forma principal (la de más puntos)
export const soloContorno = (geo) => ({
  ...geo,
  features: geo.features.map((f) => {
    const polis = f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates;
    const principal = polis.reduce((a, b) => (b[0].length > a[0].length ? b : a));
    return { ...f, geometry: { type: 'Polygon', coordinates: [principal[0]] } };
  }),
});

/** ¿El punto está dentro del contorno de Bolivia? */
export const dentroDeBolivia = (lat, lng, contorno) =>
  !!contorno && contorno.features.some((f) => booleanPointInPolygon([lng, lat], f));

// ---- Valor de riesgo de cada zona (0 a 1): es lo que se interpola en la superficie ----
// El backend marca ALTO si encontró algún vector y BAJO si no; el número de vectores
// encontrados (de los 19 que evalúa el modelo) gradúa la intensidad.
const TOTAL_VECTORES = 19;
const PESO_BASE = { BAJO: 0.08, MEDIO: 0.3, ALTO: 0.3, CRITICO: 0.6 };
export const pesoRiesgo = (zona) => {
  const vectores = !zona.vector || zona.vector === 'Ninguno' ? 0 : zona.vector.split(', ').length;
  const base = PESO_BASE[(zona.nivel_riesgo_reproduccion || 'BAJO').toUpperCase()] ?? PESO_BASE.BAJO;
  if (vectores === 0) return base;
  return Math.min(1, base + (1 - base) * (vectores / TOTAL_VECTORES));
};

/**
 * Carga el contorno de Bolivia y las zonas analizadas, y calcula la superficie de riesgo.
 * Devuelve { contorno, superficie, agregarZona, cargando }: agregarZona suma un análisis nuevo
 * al calor; cargando es true hasta que terminan de llegar el contorno y las zonas.
 */
export function useSuperficieRiesgo() {
  const [contorno, setContorno] = useState(null);
  const [zonas, setZonas] = useState([]);
  const [pendientes, setPendientes] = useState(2); // descargas que faltan (contorno y zonas)

  useEffect(() => {
    let vivo = true; // en desarrollo React monta el efecto dos veces: solo cuenta la última
    setPendientes(2);
    const listo = () => { if (vivo) setPendientes((n) => n - 1); };
    // Contorno oficial de Bolivia (OpenStreetMap), en public/data: funciona en Render sin servicios externos
    fetch('/data/bolivia-pais.json')
      .then((res) => res.json())
      .then((geo) => setContorno(soloContorno(geo)))
      .catch((err) => console.error('No se pudo cargar bolivia-pais.json:', err))
      .finally(listo);

    // Zonas ya analizadas (GET del backend): alimentan la superficie de riesgo
    fetch(`${API_URL}/bolivia/bolivia/`)
      .then((res) => (res.ok ? res.json() : []))
      .then((datos) => setZonas(Array.isArray(datos) ? datos : []))
      .catch((err) => console.error('No se pudieron cargar las zonas analizadas:', err))
      .finally(listo);
    return () => { vivo = false; };
  }, []);

  // Superficie continua (IDW sobre una grilla): solo con las zonas que caen dentro de Bolivia
  const datosIdw = useMemo(() => (!contorno ? [] : zonas
    .map((z) => ({ lat: Number(z.latitud), lng: Number(z.longitud), valor: pesoRiesgo(z) }))
    .filter((p) => Number.isFinite(p.lat) && Number.isFinite(p.lng) && dentroDeBolivia(p.lat, p.lng, contorno))
  ), [zonas, contorno]);
  const grilla = useMemo(() => crearGrilla(LIMITES_GRILLA), []);
  const superficie = useMemo(
    () => (contorno ? calcularSuperficie(grilla, datosIdw, contorno) : null),
    [grilla, datosIdw, contorno],
  );

  const agregarZona = useCallback((zona) => setZonas((prev) => [...prev, zona]), []);
  return { contorno, superficie, agregarZona, cargando: pendientes > 0 };
}
