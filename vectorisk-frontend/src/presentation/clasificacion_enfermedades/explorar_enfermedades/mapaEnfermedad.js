/**
 * MAPA DE LA ENFERMEDAD: dónde puede estar hoy, según los vectores que encontró el mapa principal.
 *
 * 1. Zonas del mapa principal (GET /bolivia/bolivia/). Cada zona trae en "vector" los nombres
 *    científicos de los vectores probables, separados por ", " (o "Ninguno").
 * 2. Se quedan las zonas con al menos un vector de la enfermedad (sus vectores en la base).
 * 3. El calor aparece solo ALREDEDOR de esas zonas (RADIO_INFLUENCIA_KM, con un desvanecido
 *    suave en el borde); el resto de Bolivia queda en gris claro. Sin zonas: toda Bolivia en gris.
 * 4. Con las mismas zonas se calcula el NIVEL DE RIESGO de la enfermedad (ver nivelDeRiesgo).
 */
import { useMemo } from 'react';

import { LIMITES_GRILLA, dentroDeBolivia, useZonasBolivia } from '../../mapa_geografico/bolivia/superficieBolivia';
import { calcularSuperficie, crearGrilla } from '../../mapa_geografico/bolivia/superficieRiesgo';

// ---- Valores que se pueden ajustar ----
export const RADIO_INFLUENCIA_KM = 50;   // hasta dónde llega el calor alrededor de cada punto
export const BORDE_DESVANECIDO_KM = 20;  // últimos km del radio en los que el calor se desvanece
const CELDA_MAPA_KM = 4;                 // celdas más finas que /bolivia: el borde del radio se ve redondo
// Intensidad de cada zona en la mitad cálida de la escala (amarillo → rojo): más vectores de la
// enfermedad en la zona = más caliente
const CALOR_MINIMO = 0.55;

// ---- Nivel de riesgo ----
// cobertura  = zonas con vectores de la enfermedad / zonas analizadas en Bolivia
// proporción = de esas zonas, las que tienen nivel_riesgo_reproduccion ALTO (o CRITICO)
// puntaje    = cobertura × (0.5 + 0.5 × proporción)
//   → sin zonas ALTO el puntaje se queda en la mitad de la cobertura; si todas son ALTO, vale la cobertura.
// Desde qué puntaje empieza cada nivel (por debajo de MEDIO es BAJO):
export const CORTES_RIESGO = { MEDIO: 0.10, ALTO: 0.18, MUY_ALTO: 0.25 };
export const NIVELES_RIESGO = ['BAJO', 'MEDIO', 'ALTO', 'MUY ALTO'];
const ES_ALTO = new Set(['ALTO', 'CRITICO']);

export function nivelDeRiesgo(conVectores, conAlto, analizadas) {
  if (!conVectores || !analizadas) return { nivel: null, puntaje: 0 };
  const cobertura = conVectores / analizadas;
  const proporcion = conAlto / conVectores;
  const puntaje = cobertura * (0.5 + 0.5 * proporcion);
  const nivel = puntaje >= CORTES_RIESGO.MUY_ALTO ? 'MUY ALTO'
    : puntaje >= CORTES_RIESGO.ALTO ? 'ALTO'
      : puntaje >= CORTES_RIESGO.MEDIO ? 'MEDIO' : 'BAJO';
  return { nivel, puntaje };
}

let grilla = null;
const grillaFina = () => (grilla ||= crearGrilla(LIMITES_GRILLA, CELDA_MAPA_KM));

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

/**
 * nombresVectores: nombres científicos de los vectores de la enfermedad.
 * Devuelve { superficie, grises, puntos (cantidad de zonas), riesgo: { nivel, puntaje }, cargando }.
 * riesgo.nivel = null si no hay zonas (SIN REGISTROS).
 */
export function useMapaEnfermedad(nombresVectores) {
  const { contorno, zonas, cargando } = useZonasBolivia();
  const clave = (nombresVectores || []).map(normalizar).filter(Boolean).sort().join('|');

  const resultado = useMemo(() => {
    if (!contorno) return { superficie: null, grises: null, puntos: 0, riesgo: { nivel: null, puntaje: 0 } };
    const nombres = clave ? clave.split('|') : [];
    const enBolivia = (z) => Number.isFinite(Number(z.latitud)) && Number.isFinite(Number(z.longitud))
      && dentroDeBolivia(Number(z.latitud), Number(z.longitud), contorno);
    const analizadas = zonas.filter(enBolivia);
    // Zonas con vectores de la enfermedad (la intensidad se gradúa con esos vectores)
    const conVectores = nombres.length ? analizadas
      .map((z) => ({ z, cuantos: vectoresDeZona(z, nombres).length }))
      .filter(({ cuantos }) => cuantos > 0) : [];
    const puntos = conVectores.map(({ z, cuantos }) => ({
      lat: Number(z.latitud),
      lng: Number(z.longitud),
      valor: CALOR_MINIMO + (1 - CALOR_MINIMO) * Math.min(1, cuantos / nombres.length),
    }));
    const conAlto = conVectores.filter(({ z }) => ES_ALTO.has(String(z.nivel_riesgo_reproduccion || '').toUpperCase())).length;
    return {
      riesgo: nivelDeRiesgo(conVectores.length, conAlto, analizadas.length),
      superficie: puntos.length
        ? calcularSuperficie(grillaFina(), puntos, contorno, { radioKm: RADIO_INFLUENCIA_KM, bordeKm: BORDE_DESVANECIDO_KM })
        : null,
      grises: contorno, // toda Bolivia en gris claro; el calor va encima, solo cerca de los puntos
      puntos: puntos.length,
    };
  }, [zonas, contorno, clave]);

  return { ...resultado, cargando };
}
