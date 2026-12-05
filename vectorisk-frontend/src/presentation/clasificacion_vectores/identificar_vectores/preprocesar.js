/**
 * Preprocesamiento de la imagen, idéntico al del modelo original (PyTorch / torchvision):
 *
 *   Image.open(f).convert('RGB')
 *   transforms.Resize((224, 224))        -> Pillow, BILINEAR (con antialias), estirando sin recortar
 *   transforms.ToTensor()                -> valores de 0 a 1, formato CHW
 *   transforms.Normalize(MEDIA, DESVIO)  -> estadísticas de ImageNet
 *
 * El redimensionado reproduce paso a paso Pillow (libImaging/Resample.c): primero horizontal,
 * después vertical, con coeficientes en punto fijo de 22 bits y redondeo a 8 bits entre pasadas.
 * Por eso no se usa el escalado del canvas (cada navegador filtra distinto).
 * Son funciones puras (sin DOM) para poder verificarlas en Node contra el modelo original.
 */

export const LADO = 224;
export const MEDIA = [0.485, 0.456, 0.406];
export const DESVIO = [0.229, 0.224, 0.225];

const BITS_PRECISION = 32 - 8 - 2; // PRECISION_BITS de Pillow
const UNO = 2 ** BITS_PRECISION;

// Filtro bilineal (triángulo) de Pillow, soporte 1
const bilineal = (x) => {
  const a = x < 0 ? -x : x;
  return a < 1 ? 1 - a : 0;
};

// precompute_coeffs + normalize_coeffs_8bpc de Pillow para un eje
function coeficientes(tamEntrada, tamSalida) {
  const escala = tamEntrada / tamSalida;
  const escalaFiltro = Math.max(escala, 1);
  const soporte = 1 * escalaFiltro;
  const ksize = Math.ceil(soporte) * 2 + 1;
  const pesos = new Int32Array(tamSalida * ksize);
  const limites = new Int32Array(tamSalida * 2);
  const k = new Float64Array(ksize);

  for (let xx = 0; xx < tamSalida; xx++) {
    const centro = (xx + 0.5) * escala;
    let xmin = Math.trunc(centro - soporte + 0.5);
    if (xmin < 0) xmin = 0;
    let xmax = Math.trunc(centro + soporte + 0.5);
    if (xmax > tamEntrada) xmax = tamEntrada;
    xmax -= xmin;

    let suma = 0;
    for (let x = 0; x < xmax; x++) {
      const w = bilineal((x + xmin - centro + 0.5) / escalaFiltro);
      k[x] = w;
      suma += w;
    }
    for (let x = 0; x < ksize; x++) {
      const w = x < xmax && suma !== 0 ? k[x] / suma : 0;
      pesos[xx * ksize + x] = Math.trunc(w < 0 ? w * UNO - 0.5 : w * UNO + 0.5);
    }
    limites[xx * 2] = xmin;
    limites[xx * 2 + 1] = xmax;
  }
  return { pesos, limites, ksize };
}

// clip8 de Pillow: quita los bits de precisión y limita a 0..255
const clip8 = (v) => {
  const r = Math.floor(v / UNO);
  return r < 0 ? 0 : r > 255 ? 255 : r;
};

/**
 * Redimensiona una imagen RGB (3 bytes por píxel, sin alfa) a ancho x alto como Pillow BILINEAR.
 */
export function redimensionarRGB(rgb, ancho, alto, anchoSalida = LADO, altoSalida = LADO) {
  let datos = rgb;
  let w = ancho;

  // Pasada horizontal (Pillow la omite si el ancho no cambia)
  if (anchoSalida !== ancho) {
    const { pesos, limites, ksize } = coeficientes(ancho, anchoSalida);
    const salida = new Uint8Array(anchoSalida * alto * 3);
    for (let y = 0; y < alto; y++) {
      const fila = y * ancho * 3;
      for (let xx = 0; xx < anchoSalida; xx++) {
        const xmin = limites[xx * 2];
        const xmax = limites[xx * 2 + 1];
        const base = xx * ksize;
        let r = UNO / 2, g = UNO / 2, b = UNO / 2;
        for (let x = 0; x < xmax; x++) {
          const p = fila + (x + xmin) * 3;
          const c = pesos[base + x];
          r += datos[p] * c;
          g += datos[p + 1] * c;
          b += datos[p + 2] * c;
        }
        const o = (y * anchoSalida + xx) * 3;
        salida[o] = clip8(r);
        salida[o + 1] = clip8(g);
        salida[o + 2] = clip8(b);
      }
    }
    datos = salida;
    w = anchoSalida;
  }

  // Pasada vertical (se omite si el alto no cambia)
  if (altoSalida !== alto) {
    const { pesos, limites, ksize } = coeficientes(alto, altoSalida);
    const salida = new Uint8Array(w * altoSalida * 3);
    for (let yy = 0; yy < altoSalida; yy++) {
      const ymin = limites[yy * 2];
      const ymax = limites[yy * 2 + 1];
      const base = yy * ksize;
      for (let x = 0; x < w; x++) {
        let r = UNO / 2, g = UNO / 2, b = UNO / 2;
        for (let y = 0; y < ymax; y++) {
          const p = ((y + ymin) * w + x) * 3;
          const c = pesos[base + y];
          r += datos[p] * c;
          g += datos[p + 1] * c;
          b += datos[p + 2] * c;
        }
        const o = (yy * w + x) * 3;
        salida[o] = clip8(r);
        salida[o + 1] = clip8(g);
        salida[o + 2] = clip8(b);
      }
    }
    datos = salida;
  }
  return datos;
}

/** RGBA (como lo entrega el canvas) -> RGB, igual que convert('RGB') de Pillow (descarta el alfa). */
export function rgbaARgb(rgba) {
  const n = rgba.length / 4;
  const rgb = new Uint8Array(n * 3);
  for (let i = 0; i < n; i++) {
    rgb[i * 3] = rgba[i * 4];
    rgb[i * 3 + 1] = rgba[i * 4 + 1];
    rgb[i * 3 + 2] = rgba[i * 4 + 2];
  }
  return rgb;
}

/** Imagen RGB 224x224 -> tensor Float32 [1, 3, 224, 224] (ToTensor + Normalize). */
export function aTensor(rgb224) {
  const plano = LADO * LADO;
  const tensor = new Float32Array(3 * plano);
  for (let i = 0; i < plano; i++) {
    for (let c = 0; c < 3; c++) {
      tensor[c * plano + i] = (rgb224[i * 3 + c] / 255 - MEDIA[c]) / DESVIO[c];
    }
  }
  return tensor;
}

/** Imagen RGB de cualquier tamaño -> tensor de entrada del modelo. */
export function preprocesar(rgb, ancho, alto) {
  return aTensor(redimensionarRGB(rgb, ancho, alto));
}

/** Softmax estable de los logits del modelo. */
export function softmax(logits) {
  const max = Math.max(...logits);
  const exps = Array.from(logits, (v) => Math.exp(v - max));
  const suma = exps.reduce((a, b) => a + b, 0);
  return exps.map((v) => v / suma);
}
