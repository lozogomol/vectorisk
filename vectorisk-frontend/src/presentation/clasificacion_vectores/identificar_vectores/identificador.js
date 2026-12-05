/**
 * Identificador de vectores con IA, en el navegador (ONNX Runtime Web, sin usar el servidor).
 * Modelo: MobileNetV2 del proyecto anterior convertido a ONNX (public/modelos/vectores.onnx,
 * ver scripts/exportar_modelo_vectores.py). El preprocesamiento está en preprocesar.js.
 */
import { preprocesar, rgbaARgb, softmax, LADO } from './preprocesar';

// ---- Criterio para dar un resultado (fácil de cambiar) ----
// Son 10 clases (al azar sería 10 %): la primera opción debe tener al menos CONFIANZA_MINIMA
// y ser por lo menos MARGEN_MINIMO veces la segunda. Si no, "No se pudo identificar con seguridad".
export const CONFIANZA_MINIMA = 0.25;
export const MARGEN_MINIMO = 1.5;

const URL_MODELO = `${import.meta.env.BASE_URL}modelos/vectores.onnx`;

/**
 * Clases en el orden de salida del modelo (orden alfabético de las carpetas del dataset).
 * `buscar`: cómo se reconoce en el catálogo de /explorar-vectores (comienzo del nombre científico).
 */
export const ESPECIES = [
  { clase: 'aedes-aegypti', cientifico: 'Aedes aegypti', comun: 'Mosquito del dengue', buscar: 'aedes aegypti' },
  { clase: 'amblyomma-cajennense', cientifico: 'Amblyomma cajennense', comun: 'Garrapata estrella', buscar: 'amblyomma cajennense' },
  { clase: 'lutzomyia', cientifico: 'Lutzomyia spp.', comun: 'Flebótomo (plumilla)', buscar: 'lutzomyia' },
  { clase: 'ornithodoros', cientifico: 'Ornithodoros spp.', comun: 'Garrapata blanda', buscar: 'ornithodoros' },
  { clase: 'panstrongylus-geniculatus', cientifico: 'Panstrongylus geniculatus', comun: 'Chinche triatomino', buscar: 'panstrongylus geniculatus' },
  { clase: 'pulex-irritans', cientifico: 'Pulex irritans', comun: 'Pulga humana', buscar: 'pulex irritans' },
  { clase: 'rhipicephalus-sanguineus', cientifico: 'Rhipicephalus sanguineus', comun: 'Garrapata marrón del perro', buscar: 'rhipicephalus sanguineus' },
  { clase: 'rhodnius', cientifico: 'Rhodnius spp.', comun: 'Chinche triatomino', buscar: 'rhodnius' },
  { clase: 'simulium', cientifico: 'Simulium spp.', comun: 'Mosca negra (jején)', buscar: 'simulium' },
  { clase: 'triatoma-infestans', cientifico: 'Triatoma infestans', comun: 'Vinchuca', buscar: 'triatoma infestans' },
];

const normalizar = (s) => (s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/\s+/g, ' ').trim();

/** Busca la especie en el catálogo de /explorar-vectores. Devuelve el vector o null. */
export function buscarEnCatalogo(especie, vectores) {
  const clave = normalizar(especie.buscar);
  return (vectores || []).find((v) => {
    const nombre = normalizar(v.nombre_cientifico);
    return nombre === clave || nombre.startsWith(`${clave} `);
  }) || null;
}

// ---- Motor (se carga una sola vez, al entrar a la página) ----
let sesionPromesa = null;

export function cargarModelo() {
  if (!sesionPromesa) {
    sesionPromesa = (async () => {
      const ort = await import('onnxruntime-web/wasm');
      ort.env.wasm.numThreads = 1; // sin hilos: no requiere cabeceras especiales del servidor
      return { ort, sesion: await ort.InferenceSession.create(URL_MODELO) };
    })().catch((err) => {
      sesionPromesa = null; // permite reintentar
      throw err;
    });
  }
  return sesionPromesa;
}

/** Píxeles RGB de la imagen tal como se ve (orientación EXIF aplicada), sin gestión de color. */
async function leerPixeles(archivo) {
  const bitmap = await createImageBitmap(archivo, {
    colorSpaceConversion: 'none',
    premultiplyAlpha: 'none',
    imageOrientation: 'from-image',
  });
  const { width, height } = bitmap;
  const lienzo = typeof OffscreenCanvas !== 'undefined'
    ? new OffscreenCanvas(width, height)
    : Object.assign(document.createElement('canvas'), { width, height });
  const ctx = lienzo.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(bitmap, 0, 0);
  bitmap.close?.();
  const { data } = ctx.getImageData(0, 0, width, height);
  return { rgb: rgbaARgb(data), ancho: width, alto: height };
}

/**
 * Clasifica una imagen (File/Blob).
 * Devuelve { ranking: [{ ...especie, probabilidad }] ordenado, seguro: boolean }.
 */
export async function identificar(archivo) {
  const [{ ort, sesion }, { rgb, ancho, alto }] = await Promise.all([cargarModelo(), leerPixeles(archivo)]);
  const entrada = new ort.Tensor('float32', preprocesar(rgb, ancho, alto), [1, 3, LADO, LADO]);
  const salida = await sesion.run({ [sesion.inputNames[0]]: entrada });
  const probabilidades = softmax(salida[sesion.outputNames[0]].data);

  const ranking = ESPECIES
    .map((especie, i) => ({ ...especie, probabilidad: probabilidades[i] }))
    .sort((a, b) => b.probabilidad - a.probabilidad);
  const [primera, segunda] = ranking;
  const seguro = primera.probabilidad >= CONFIANZA_MINIMA
    && primera.probabilidad >= MARGEN_MINIMO * segunda.probabilidad;
  return { ranking, seguro };
}
