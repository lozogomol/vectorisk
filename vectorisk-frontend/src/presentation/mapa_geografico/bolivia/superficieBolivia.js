/**
 * DATOS DEL MAPA DE CALOR DE BOLIVIA, compartidos por /bolivia y por los mapas fijos
 * (por ejemplo el de /explorar-enfermedades): contorno del país, departamentos, zonas
 * analizadas por el backend y la superficie de riesgo calculada a partir de ellas
 * (interpolación IDW, ver superficieRiesgo.js).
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

// La grilla es siempre la misma: se crea una sola vez
let grilla = null;
const grillaBolivia = () => (grilla ||= crearGrilla(LIMITES_GRILLA));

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

/** ¿El punto está dentro de alguna forma de la colección (país o departamentos)? */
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
 * Superficie de calor con las zonas dadas, recortada a `recorte` (FeatureCollection: el país
 * o algunos departamentos). Solo cuentan las zonas que caen dentro del recorte. null = sin datos.
 */
export function superficieDeZonas(zonas, recorte) {
  if (!recorte || !recorte.features.length) return null;
  const puntos = zonas
    .map((z) => ({ lat: Number(z.latitud), lng: Number(z.longitud), valor: pesoRiesgo(z) }))
    .filter((p) => Number.isFinite(p.lat) && Number.isFinite(p.lng) && dentroDeBolivia(p.lat, p.lng, recorte));
  return calcularSuperficie(grillaBolivia(), puntos, recorte);
}

// Los 9 departamentos (public/data): se descargan una sola vez
let departamentosPromesa = null;
export const cargarDepartamentos = () => {
  departamentosPromesa ||= fetch('/data/bolivia-departamentos.json')
    .then((res) => { if (!res.ok) throw new Error(`HTTP ${res.status}`); return res.json(); })
    .catch((err) => { departamentosPromesa = null; throw err; });
  return departamentosPromesa;
};

/**
 * Carga el contorno de Bolivia y las zonas analizadas (GET /bolivia/bolivia/, las mismas del
 * mapa principal). Devuelve { contorno, zonas, agregarZona, cargando }.
 */
export function useZonasBolivia() {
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
      .then((geo) => vivo && setContorno(soloContorno(geo)))
      .catch((err) => console.error('No se pudo cargar bolivia-pais.json:', err))
      .finally(listo);

    // Zonas ya analizadas (GET del backend): alimentan la superficie de riesgo
    fetch(`${API_URL}/bolivia/bolivia/`)
      .then((res) => (res.ok ? res.json() : []))
      .then((datos) => vivo && setZonas(Array.isArray(datos) ? datos : []))
      .catch((err) => console.error('No se pudieron cargar las zonas analizadas:', err))
      .finally(listo);
    return () => { vivo = false; };
  }, []);

  const agregarZona = useCallback((zona) => setZonas((prev) => [...prev, zona]), []);
  return { contorno, zonas, agregarZona, cargando: pendientes > 0 };
}

/**
 * Mapa principal (/bolivia): superficie con todas las zonas, recortada al país.
 * Devuelve { contorno, superficie, agregarZona, cargando }.
 */
export function useSuperficieRiesgo() {
  const { contorno, zonas, agregarZona, cargando } = useZonasBolivia();
  const superficie = useMemo(() => (contorno ? superficieDeZonas(zonas, contorno) : null), [zonas, contorno]);
  return { contorno, superficie, agregarZona, cargando };
}
