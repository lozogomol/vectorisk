/**
 * MAPA DE LA ENFERMEDAD: dónde puede estar hoy, según los vectores que encontró el mapa principal.
 *
 * 1. Zonas del mapa principal (GET /bolivia/bolivia/). Cada zona trae en "vector" los nombres
 *    científicos de los vectores probables, separados por ", " (o "Ninguno").
 * 2. Se quedan las zonas con al menos un vector de la enfermedad (sus vectores en la base).
 * 3. Los departamentos con al menos una de esas zonas se pintan con la superficie de calor
 *    (IDW solo con esas zonas, recortada a esos departamentos); los demás quedan en gris.
 *    Sin zonas: toda Bolivia en gris.
 */
import { useEffect, useMemo, useState } from 'react';
import booleanPointInPolygon from '@turf/boolean-point-in-polygon';

import { cargarDepartamentos, superficieDeZonas, useZonasBolivia } from '../../mapa_geografico/bolivia/superficieBolivia';

const normalizar = (t) => String(t || '').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/\s+/g, ' ').trim().toLowerCase();

// ---- Correspondencia entre los nombres del mapa y los vectores de la enfermedad ----
// Regla: mismo nombre científico (sin importar mayúsculas ni tildes). Si el vector de la
// enfermedad está registrado solo por su género ("Rhodnius sp.", "Lutzomyia spp."), vale
// cualquier especie de ese género que aparezca en el mapa.
// MAPEO: nombres del mapa que no coinciden exacto con el vector registrado → nombre registrado.
// (Hoy los 14 nombres del mapa que transmiten alguna de las enfermedades coinciden exacto;
// se deja la tabla para sinónimos o nombres antiguos.)
// Ejemplo: { 'Triatoma sordida': 'Triatoma sordida' }
export const MAPEO_NOMBRES_MAPA = {};

export function coincideVector(nombreMapa, nombreVector) {
  const mapa = normalizar(MAPEO_NOMBRES_MAPA[nombreMapa] || nombreMapa);
  const vector = normalizar(nombreVector);
  if (!mapa || !vector) return false;
  if (mapa === vector) return true;
  const genero = vector.match(/^(\S+) spp?\.?$/);
  return !!genero && mapa.split(' ')[0] === genero[1];
}

/** Vectores de la zona (nombres del mapa) que transmiten la enfermedad */
const vectoresDeZona = (zona, nombresVectores) => String(zona.vector || '')
  .split(', ')
  .map((n) => n.trim())
  .filter((n) => n && n !== 'Ninguno' && nombresVectores.some((v) => coincideVector(n, v)));

/**
 * nombresVectores: nombres científicos de los vectores de la enfermedad.
 * Devuelve { superficie, grises, presentes (nombres de departamentos), cargando }.
 */
export function useMapaEnfermedad(nombresVectores) {
  const { zonas, cargando: cargandoZonas } = useZonasBolivia();
  const [departamentos, setDepartamentos] = useState(null);

  useEffect(() => {
    let vivo = true;
    cargarDepartamentos()
      .then((geo) => vivo && setDepartamentos(geo))
      .catch((err) => { console.error('No se pudo cargar bolivia-departamentos.json:', err); if (vivo) setDepartamentos({ type: 'FeatureCollection', features: [] }); });
    return () => { vivo = false; };
  }, []);

  const clave = nombresVectores.map(normalizar).sort().join('|');

  const resultado = useMemo(() => {
    if (!departamentos) return { superficie: null, grises: null, presentes: [] };
    const nombres = clave ? clave.split('|') : [];
    // Zonas con vectores de la enfermedad (la intensidad se gradúa con esos vectores)
    const zonasEnf = zonas
      .map((z) => ({ ...z, vector: vectoresDeZona(z, nombres).join(', ') }))
      .filter((z) => z.vector && Number.isFinite(Number(z.latitud)) && Number.isFinite(Number(z.longitud)));
    const conPuntos = departamentos.features.filter((f) =>
      zonasEnf.some((z) => booleanPointInPolygon([Number(z.longitud), Number(z.latitud)], f)));
    const recorte = { type: 'FeatureCollection', features: conPuntos };
    return {
      superficie: conPuntos.length ? superficieDeZonas(zonasEnf, recorte) : null,
      grises: { type: 'FeatureCollection', features: departamentos.features.filter((f) => !conPuntos.includes(f)) },
      presentes: conPuntos.map((f) => f.properties.nombre).sort((a, b) => a.localeCompare(b, 'es')),
    };
  }, [zonas, departamentos, clave]);

  return { ...resultado, cargando: cargandoZonas || !departamentos };
}
