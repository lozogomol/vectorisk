/**
 * SUPERFICIE CONTINUA DE RIESGO sobre toda Bolivia (calor / frío).
 *
 * 1. Grilla fina sobre Bolivia (celdas de CELDA_KM km), alineada con la proyección del mapa
 *    (Web Mercator), para que la imagen calce exacto con el mapa.
 * 2. Cada celda toma un valor por IDW (ponderación inversa a la distancia, potencia POTENCIA_IDW)
 *    a partir de las zonas analizadas por el backend.
 * 3. Se pinta en un canvas chico (1 píxel = 1 celda), se agranda con suavizado (degradado
 *    continuo, sin bordes entre celdas) y se recorta con el contorno de Bolivia.
 * 4. Sale una imagen que el mapa dibuja con una sola capa (mucho más fluido que miles de polígonos).
 */
import { MAPA, hexARgb } from '../../welcome/fondo/colores';

// ---- Valores que se pueden ajustar ----
export const CELDA_KM = 12;       // tamaño de celda: más chico = más detalle y más cálculo
export const POTENCIA_IDW = 2;    // 2 = clásico; más alto = cada punto influye en una zona más pequeña
const LADO_IMAGEN = 1400;         // píxeles del lado mayor de la imagen final (nitidez del borde)

const KM_POR_GRADO = 111.32;
const RAD = Math.PI / 180;

// ---- Proyección Web Mercator (la del mapa) ----
const mercY = (lat) => Math.log(Math.tan(Math.PI / 4 + (lat * RAD) / 2));
const latDeMercY = (y) => (2 * Math.atan(Math.exp(y)) - Math.PI / 2) / RAD;

// ---- Niveles (el valor va de 0 a 1) ----
export const NIVELES = [
  { hasta: 0.25, nombre: 'BAJO' },
  { hasta: 0.5, nombre: 'MEDIO' },
  { hasta: 0.75, nombre: 'ALTO' },
  { hasta: Infinity, nombre: 'MUY ALTO' },
];
export const nivelDe = (v) => NIVELES.find((n) => v < n.hasta).nombre;
export const formatoValor = (v) => `${Math.round(v * 100)} / 100`;

// ---- Escala de color (frío -> caliente), tabla de 256 colores ----
const TABLA = (() => {
  const paradas = MAPA.calor.map(hexARgb);
  const tabla = new Uint8ClampedArray(256 * 3);
  for (let i = 0; i < 256; i++) {
    const t = (i / 255) * (paradas.length - 1);
    const k = Math.min(paradas.length - 2, Math.floor(t));
    const f = t - k;
    for (let c = 0; c < 3; c++) tabla[i * 3 + c] = paradas[k][c] + (paradas[k + 1][c] - paradas[k][c]) * f;
  }
  return tabla;
})();

/** IDW en un punto. `puntos`: [{ lat, lng, valor }] */
export function idw(lat, lng, puntos, potencia = POTENCIA_IDW) {
  if (!puntos.length) return null;
  const kx = KM_POR_GRADO * Math.cos(lat * RAD);
  let suma = 0;
  let pesos = 0;
  for (const p of puntos) {
    const dx = (p.lng - lng) * kx;
    const dy = (p.lat - lat) * KM_POR_GRADO;
    const d2 = dx * dx + dy * dy;
    if (d2 < 0.25) return p.valor; // a menos de 500 m: el valor del propio punto
    const w = potencia === 2 ? 1 / d2 : 1 / Math.pow(d2, potencia / 2);
    suma += w * p.valor;
    pesos += w;
  }
  return suma / pesos;
}

/** Dibuja los anillos de un Polygon/MultiPolygon en un contexto 2D con la función `aPixel` */
const trazar = (ctx, geometria, aPixel) => {
  const polis = geometria.type === 'Polygon' ? [geometria.coordinates] : geometria.coordinates;
  for (const poli of polis) {
    for (const anillo of poli) {
      anillo.forEach(([lng, lat], i) => {
        const [x, y] = aPixel(lng, lat);
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      });
      ctx.closePath();
    }
  }
};

const crearCanvas = (w, h) => {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
};

/**
 * Grilla de Bolivia: geometría de las celdas y a qué departamento pertenece cada una.
 * Solo depende de los contornos, así que se calcula una vez.
 * `limites`: [oeste, sur, este, norte] en grados.
 */
export function crearGrilla(limites, departamentos, celdaKm = CELDA_KM) {
  const [oeste, sur, este, norte] = limites;
  const paso = celdaKm / KM_POR_GRADO;                 // grados de longitud por celda
  const yArriba = mercY(norte);
  const yAbajo = mercY(sur);
  const pasoY = paso * RAD;                            // misma escala en Mercator
  const ancho = Math.ceil((este - oeste) / paso);
  const alto = Math.ceil((yArriba - yAbajo) / pasoY);
  const esteReal = oeste + ancho * paso;
  const yAbajoReal = yArriba - alto * pasoY;

  // posición de cada celda (lng y lat de su centro)
  const lngs = Float64Array.from({ length: ancho }, (_, c) => oeste + (c + 0.5) * paso);
  const lats = Float64Array.from({ length: alto }, (_, r) => latDeMercY(yArriba - (r + 0.5) * pasoY));

  // Departamento de cada celda: se pinta cada uno con un color (rojo = índice + 1) y se lee
  const canvas = crearCanvas(ancho, alto);
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  const aCelda = (lng, lat) => [(lng - oeste) / paso, (yArriba - mercY(lat)) / pasoY];
  departamentos.features.forEach((f, i) => {
    ctx.fillStyle = `rgb(${i + 1}, 0, 0)`;
    ctx.beginPath();
    trazar(ctx, f.geometry, aCelda);
    ctx.fill('evenodd');
  });
  const px = ctx.getImageData(0, 0, ancho, alto).data;
  const depto = new Int8Array(ancho * alto).fill(-1);
  for (let i = 0; i < depto.length; i++) {
    if (px[i * 4 + 3] >= 128) depto[i] = Math.min(departamentos.features.length, Math.max(1, Math.round(px[i * 4]))) - 1;
  }

  return {
    ancho, alto, lngs, lats, depto,
    // esquinas de la imagen para MapLibre: arriba-izq, arriba-der, abajo-der, abajo-izq
    esquinas: [[oeste, norte], [esteReal, norte], [esteReal, latDeMercY(yAbajoReal)], [oeste, latDeMercY(yAbajoReal)]],
    aFraccion: (lng, lat) => [(lng - oeste) / (esteReal - oeste), (yArriba - mercY(lat)) / (yArriba - yAbajoReal)],
  };
}

/**
 * Calcula la superficie y la pinta.
 * Devuelve { url, esquinas, promedios } o null si no hay datos.
 * `promedios[i]` = valor medio del departamento i (orden de `departamentos.features`).
 */
export function calcularSuperficie(grilla, puntos, contorno, numDepartamentos) {
  if (!grilla || !puntos.length) return null;
  const { ancho, alto, lngs, lats, depto } = grilla;

  // 1) valor de cada celda (IDW) y su color
  const chico = crearCanvas(ancho, alto);
  const cctx = chico.getContext('2d');
  const img = cctx.createImageData(ancho, alto);
  const sumas = new Float64Array(numDepartamentos);
  const cuentas = new Uint32Array(numDepartamentos);
  for (let r = 0; r < alto; r++) {
    for (let c = 0; c < ancho; c++) {
      const i = r * ancho + c;
      const v = idw(lats[r], lngs[c], puntos);
      const k = Math.round(Math.min(1, Math.max(0, v)) * 255) * 3;
      img.data[i * 4] = TABLA[k];
      img.data[i * 4 + 1] = TABLA[k + 1];
      img.data[i * 4 + 2] = TABLA[k + 2];
      img.data[i * 4 + 3] = 255;
      if (depto[i] >= 0) { sumas[depto[i]] += v; cuentas[depto[i]]++; }
    }
  }
  cctx.putImageData(img, 0, 0);

  // 2) agrandar con suavizado (degradado continuo) y recortar con el contorno de Bolivia
  const escala = LADO_IMAGEN / Math.max(ancho, alto);
  const W = Math.round(ancho * escala);
  const H = Math.round(alto * escala);
  const grande = crearCanvas(W, H);
  const gctx = grande.getContext('2d');
  gctx.beginPath();
  contorno.features.forEach((f) => trazar(gctx, f.geometry, (lng, lat) => {
    const [fx, fy] = grilla.aFraccion(lng, lat);
    return [fx * W, fy * H];
  }));
  gctx.clip('evenodd');
  gctx.imageSmoothingEnabled = true;
  gctx.imageSmoothingQuality = 'high';
  gctx.drawImage(chico, 0, 0, W, H);

  const promedios = Array.from(sumas, (s, i) => (cuentas[i] ? s / cuentas[i] : null));
  return { url: grande.toDataURL('image/png'), esquinas: grilla.esquinas, promedios };
}
