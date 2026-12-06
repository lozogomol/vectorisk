/**
 * CATÁLOGO DE VECTORES — traduce cada clase del modelo de IA (texto técnico, p. ej.
 * "triatoma-infestans") a nombres legibles, taxonomía y enfermedades que transmite.
 * Se usa como respaldo cuando el vector no existe en la base de datos de /explorar-vectores.
 *
 * Taxonomía: los mosquitos, flebótomos y moscas negras son Diptera; chinches triatominos,
 * Hemiptera (Reduviidae); pulgas, Siphonaptera; garrapatas, Ixodida (duras: Ixodidae,
 * blandas: Argasidae).
 */
export const CATALOGO_VECTORES = {
  'aedes-aegypti': {
    comun: 'Mosquito del dengue',
    cientifico: 'Aedes aegypti',
    orden: 'Diptera',
    familia: 'Culicidae',
    enfermedades: [
      { enfermedad: 'Dengue', tipo: 'Viral' },
      { enfermedad: 'Zika', tipo: 'Viral' },
      { enfermedad: 'Chikungunya', tipo: 'Viral' },
      { enfermedad: 'Fiebre amarilla', tipo: 'Viral' },
    ],
  },
  'amblyomma-cajennense': {
    comun: 'Garrapata estrella',
    cientifico: 'Amblyomma cajennense',
    orden: 'Ixodida',
    familia: 'Ixodidae',
    enfermedades: [{ enfermedad: 'Fiebre manchada', tipo: 'Bacteriana' }],
  },
  lutzomyia: {
    comun: 'Flebótomo',
    cientifico: 'Lutzomyia sp.',
    orden: 'Diptera',
    familia: 'Psychodidae',
    enfermedades: [{ enfermedad: 'Leishmaniasis', tipo: 'Parasitaria' }],
  },
  ornithodoros: {
    comun: 'Garrapata blanda',
    cientifico: 'Ornithodoros sp.',
    orden: 'Ixodida',
    familia: 'Argasidae',
    enfermedades: [{ enfermedad: 'Fiebre recurrente', tipo: 'Bacteriana' }],
  },
  'panstrongylus-geniculatus': {
    comun: 'Chinche',
    cientifico: 'Panstrongylus geniculatus',
    orden: 'Hemiptera',
    familia: 'Reduviidae',
    enfermedades: [{ enfermedad: 'Chagas', tipo: 'Parasitaria' }],
  },
  'pulex-irritans': {
    comun: 'Pulga humana',
    cientifico: 'Pulex irritans',
    orden: 'Siphonaptera',
    familia: 'Pulicidae',
    enfermedades: [{ enfermedad: 'Peste', tipo: 'Bacteriana' }],
  },
  'rhipicephalus-sanguineus': {
    comun: 'Garrapata café del perro',
    cientifico: 'Rhipicephalus sanguineus',
    orden: 'Ixodida',
    familia: 'Ixodidae',
    enfermedades: [
      { enfermedad: 'Ehrlichiosis', tipo: 'Bacteriana' },
      { enfermedad: 'Fiebre manchada', tipo: 'Bacteriana' },
    ],
  },
  rhodnius: {
    comun: 'Chinche besucona',
    cientifico: 'Rhodnius sp.',
    orden: 'Hemiptera',
    familia: 'Reduviidae',
    enfermedades: [{ enfermedad: 'Chagas', tipo: 'Parasitaria' }],
  },
  simulium: {
    comun: 'Mosca negra',
    cientifico: 'Simulium sp.',
    orden: 'Diptera',
    familia: 'Simuliidae',
    enfermedades: [{ enfermedad: 'Oncocercosis', tipo: 'Parasitaria' }],
  },
  'triatoma-infestans': {
    comun: 'Vinchuca',
    cientifico: 'Triatoma infestans',
    orden: 'Hemiptera',
    familia: 'Reduviidae',
    enfermedades: [{ enfermedad: 'Chagas', tipo: 'Parasitaria' }],
  },
};

// "rhipicephalus-sanguineus" -> "Rhipicephalus sanguineus" (solo si una clase faltara en el catálogo)
const sinGuiones = (clase) => {
  const texto = String(clase || '').replace(/[-_]+/g, ' ').trim();
  return texto.charAt(0).toUpperCase() + texto.slice(1);
};

/** Datos del catálogo para una clase del modelo; nunca devuelve el texto técnico con guiones. */
export function datosDelCatalogo(clase) {
  return CATALOGO_VECTORES[clase] || {
    comun: sinGuiones(clase),
    cientifico: sinGuiones(clase),
    orden: '',
    familia: '',
    enfermedades: [],
  };
}

// Enfermedades guardadas en la base ("Dengue\nZika" + tipos) -> [{ enfermedad, tipo }]
const enfermedadesDeLaBase = (vector) => {
  if (!vector?.enfermedades) return [];
  const enf = vector.enfermedades.split(/[\n,;]+/).map((s) => s.trim()).filter(Boolean);
  const tipos = (vector.tipo_enfermedad || '').split(/[\n,;]+/).map((s) => s.trim()).filter(Boolean);
  return enf.map((e, i) => ({ enfermedad: e, tipo: tipos[i] || tipos[0] || '' }));
};

/**
 * Une los datos de la base de datos (si el vector existe en /explorar-vectores) con el catálogo:
 * cada campo sale de la base y, si está vacío, del catálogo.
 * Devuelve { comun, cientifico, orden, familia, enfermedades, vectorBD }.
 */
export function datosDelVector(clase, vectorBD) {
  const cat = datosDelCatalogo(clase);
  const enfBD = enfermedadesDeLaBase(vectorBD);
  return {
    comun: vectorBD?.nombre_comun?.trim() || cat.comun,
    cientifico: vectorBD?.nombre_cientifico?.trim() || cat.cientifico,
    orden: vectorBD?.orden?.trim() || cat.orden,
    familia: vectorBD?.familia?.trim() || cat.familia,
    enfermedades: enfBD.length ? enfBD : cat.enfermedades,
    vectorBD: vectorBD || null,
  };
}
