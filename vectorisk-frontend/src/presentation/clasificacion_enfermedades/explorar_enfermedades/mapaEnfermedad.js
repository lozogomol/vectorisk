/**
 * MAPA DE LA ENFERMEDAD: en qué departamentos puede estar hoy, según los vectores que encontró
 * el mapa principal.
 *
 * 1. Zonas del mapa principal (GET /bolivia/bolivia/). Cada zona trae en "vector" los nombres
 *    científicos de los vectores probables, separados por ", " (o "Ninguno").
 * 2. PUNTOS DE LA ENFERMEDAD: zonas con al menos un vector de la enfermedad (sus vectores en la base).
 * 3. DEPARTAMENTOS DETECTADOS: los que tienen al menos uno de esos puntos
 *    (public/data/bolivia-departamentos.json).
 * 4. Se pinta TODO cada departamento detectado con la superficie térmica (IDW, la misma escala
 *    del mapa principal), recortada exacto a la unión de esos departamentos. Calor: los puntos de
 *    la enfermedad (más vectores de la enfermedad en la zona = más caliente). Frío: las zonas
 *    analizadas de esos departamentos donde no se encontró ningún vector de la enfermedad.
 * 5. Los demás departamentos quedan en gris claro. Sin puntos: toda Bolivia en gris.
 */
import { useEffect, useMemo, useState } from 'react';

import { LIMITES_GRILLA, dentroDeBolivia, useZonasBolivia } from '../../mapa_geografico/bolivia/superficieBolivia';
import { calcularSuperficie, crearGrilla } from '../../mapa_geografico/bolivia/superficieRiesgo';

// ---- Valores que se pueden ajustar ----
// Intensidad de los puntos de la enfermedad en la mitad cálida de la escala (amarillo → rojo):
// más vectores de la enfermedad en la zona = más caliente
const CALOR_MINIMO = 0.55;
// Zonas analizadas de los departamentos detectados sin vectores de la enfermedad (azul, frío)
const VALOR_FRIO = 0.08;

// La grilla es la misma del mapa principal: se crea una sola vez
let grilla = null;
const grillaBolivia = () => (grilla ||= crearGrilla(LIMITES_GRILLA));

// Departamentos (se descargan una sola vez)
let departamentosPromesa = null;
const cargarDepartamentos = () => {
  departamentosPromesa ||= fetch('/data/bolivia-departamentos.json')
    .then((res) => { if (!res.ok) throw new Error(`HTTP ${res.status}`); return res.json(); })
    .catch((err) => { departamentosPromesa = null; throw err; });
  return departamentosPromesa;
};

const normalizar = (t) => String(t || '').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/\s+/g, ' ').trim().toLowerCase();

// ---- Correspondencia entre los nombres del mapa y los vectores de la enfermedad ----
// Regla: mismo nombre científico (sin importar mayúsculas ni tildes). Si el vector de la
// enfermedad está registrado solo por su género ("Rhodnius sp.", "Lutzomyia spp."), vale
// cualquier especie de ese género que aparezca en el mapa.
// MAPEO: nombres del mapa que no coinciden exacto con el vector registrado → nombre registrado.
// (Hoy los 14 nombres del mapa que transmiten alguna de las enfermedades coinciden exacto;
// se deja la tabla para sinónimos o nombres antiguos.)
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
  .split(',')
  .map((n) => n.trim())
  .filter((n) => n && n !== 'Ninguno' && nombresVectores.some((v) => coincideVector(n, v)));

// Distancia aproximada (grados²) del punto al vértice más cercano del departamento: para los
// puntos que caen justo en un borde, donde dos contornos no calzan al milímetro
const distanciaAlBorde = (lat, lng, feature) => {
  const polis = feature.geometry.type === 'Polygon' ? [feature.geometry.coordinates] : feature.geometry.coordinates;
  let minimo = Infinity;
  for (const poli of polis) for (const [x, y] of poli[0]) minimo = Math.min(minimo, (x - lng) ** 2 + (y - lat) ** 2);
  return minimo;
};

/** Departamento (feature) que contiene el punto; si cae justo en un borde, el más cercano */
function departamentoDe(lat, lng, departamentos) {
  const dentro = departamentos.features.find((f) => dentroDeBolivia(lat, lng, { features: [f] }));
  if (dentro) return dentro;
  return departamentos.features.reduce((a, b) => (distanciaAlBorde(lat, lng, b) < distanciaAlBorde(lat, lng, a) ? b : a));
}

/**
 * nombresVectores: nombres científicos de los vectores de la enfermedad.
 * Devuelve { superficie, grises, puntos (cantidad), departamentos (nombres pintados), cargando }.
 */
export function useMapaEnfermedad(nombresVectores) {
  const { contorno, zonas, cargando } = useZonasBolivia();
  const [departamentos, setDepartamentos] = useState(null);
  const clave = (nombresVectores || []).map(normalizar).filter(Boolean).sort().join('|');

  useEffect(() => {
    let vivo = true;
    cargarDepartamentos()
      .then((geo) => vivo && setDepartamentos(geo))
      .catch((err) => console.error('No se pudo cargar bolivia-departamentos.json:', err));
    return () => { vivo = false; };
  }, []);

  const resultado = useMemo(() => {
    const vacio = { superficie: null, grises: contorno, puntos: 0, departamentos: [] };
    if (!contorno || !departamentos) return vacio;
    const nombres = clave ? clave.split('|') : [];
    // Zonas analizadas dentro de Bolivia, cada una con su departamento
    const analizadas = zonas
      .map((z) => ({ z, lat: Number(z.latitud), lng: Number(z.longitud) }))
      .filter(({ lat, lng }) => Number.isFinite(lat) && Number.isFinite(lng) && dentroDeBolivia(lat, lng, contorno))
      .map((p) => ({ ...p, cuantos: nombres.length ? vectoresDeZona(p.z, nombres).length : 0, depto: departamentoDe(p.lat, p.lng, departamentos) }));

    const deLaEnfermedad = analizadas.filter((p) => p.cuantos > 0);
    if (!deLaEnfermedad.length) return vacio;

    // Departamentos con al menos un punto de la enfermedad: se pintan completos
    const detectados = departamentos.features.filter((f) => deLaEnfermedad.some((p) => p.depto === f));
    const puntos = analizadas
      .filter((p) => detectados.includes(p.depto))
      .map((p) => ({
        lat: p.lat,
        lng: p.lng,
        valor: p.cuantos > 0 ? CALOR_MINIMO + (1 - CALOR_MINIMO) * Math.min(1, p.cuantos / nombres.length) : VALOR_FRIO,
      }));
    return {
      superficie: calcularSuperficie(grillaBolivia(), puntos, { type: 'FeatureCollection', features: detectados }),
      grises: contorno, // toda Bolivia en gris claro; el calor va encima, solo en los departamentos detectados
      puntos: deLaEnfermedad.length,
      departamentos: detectados.map((f) => f.properties.nombre),
    };
  }, [zonas, contorno, departamentos, clave]);

  return { ...resultado, cargando: cargando || !departamentos };
}
