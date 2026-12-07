/**
 * Motor de /identificar-enfermedades: el RandomForest de síntomas del proyecto viejo
 * (scikit-learn, 100 árboles, 18 variables) evaluado en el navegador, y la lógica tipo
 * "Akinator" que elige cada pregunta por ganancia de información.
 *
 * El bosque viene de modelo_enfermedades.json (scripts/exportar_modelo_enfermedades.py).
 * Con todas las variables conocidas da exactamente el mismo predict_proba que scikit-learn.
 *
 * Variables sin responder o respondidas "NO SÉ": en cada nodo que pregunta por ellas se siguen
 * LAS DOS ramas y se promedian según cuántas muestras de entrenamiento fueron a cada lado
 * (el manejo clásico de valores faltantes en árboles, C4.5). Es más correcto que poner la media
 * o la moda: con variables 0/1 y umbral 0.5, la media (p. ej. 0.46) equivale siempre a "NO"
 * y la moda inventa una respuesta; promediar las ramas no supone nada.
 */

// ---- Umbrales (constantes para ajustar) ----
export const UMBRAL_CONFIANZA = 0.7;   // la más probable debe superar esto…
export const VENTAJA_MINIMA = 0.25;    // …y sacarle esta ventaja a la segunda
export const UMBRAL_DESCARTE = 0.02;   // por debajo de esto en dos pasos seguidos: DESCARTADA
export const GANANCIA_MINIMA = 0.003;  // bits: por debajo, la pregunta ya no aporta
export const MAX_PREGUNTAS = 18;       // tope de seguridad (normalmente para mucho antes)

const AJUSTES = {
  umbral: UMBRAL_CONFIANZA, ventaja: VENTAJA_MINIMA, descarte: UMBRAL_DESCARTE,
  maximo: MAX_PREGUNTAS, ganancia: GANANCIA_MINIMA,
};

const SUAVIZADO = 1; // Laplace, para estimar P(SÍ) de cada pregunta según la enfermedad

/**
 * Las preguntas. `variable` es el índice en las 18 variables del modelo (en orden):
 * la edad (0) es numérica y se convierte en dos preguntas por rango; el resto son 0/1.
 * `resumen` es el texto corto que se muestra en TUS RESPUESTAS.
 */
export const PREGUNTAS = [
  { id: 'menor_15', variable: 0, edad: [0, 15], texto: '¿Tienes menos de 15 años?', resumen: 'Menor de 15 años' },
  { id: 'mayor_60', variable: 0, edad: [60, Infinity], texto: '¿Tienes 60 años o más?', resumen: '60 años o más' },
  { id: 'diabetes', variable: 1, texto: '¿Tienes diabetes?', resumen: 'Diabetes' },
  { id: 'hipertension', variable: 2, texto: '¿Tienes presión alta?', resumen: 'Presión alta' },
  { id: 'asma', variable: 3, texto: '¿Tienes asma?', resumen: 'Asma' },
  { id: 'desnutricion', variable: 4, texto: '¿Tienes desnutrición o bajo peso?', resumen: 'Desnutrición' },
  { id: 'fiebre', variable: 5, texto: '¿Tienes fiebre alta?', resumen: 'Fiebre alta' },
  { id: 'cabeza', variable: 6, texto: '¿Te duele la cabeza?', resumen: 'Dolor de cabeza' },
  { id: 'nariz', variable: 7, texto: '¿Te sangra la nariz?', resumen: 'Sangrado de nariz' },
  { id: 'encias', variable: 8, texto: '¿Te sangran las encías?', resumen: 'Sangrado de encías' },
  { id: 'musculos', variable: 9, texto: '¿Te duelen los músculos?', resumen: 'Dolor muscular' },
  { id: 'articulaciones', variable: 10, texto: '¿Te duelen las articulaciones?', resumen: 'Dolor de articulaciones' },
  { id: 'vomitos', variable: 11, texto: '¿Has tenido vómitos?', resumen: 'Vómitos' },
  { id: 'manchas', variable: 12, texto: '¿Te salieron manchas en la piel?', resumen: 'Manchas en la piel' },
  { id: 'cansancio', variable: 13, texto: '¿Sientes un cansancio extremo?', resumen: 'Cansancio extremo' },
  { id: 'amarilla', variable: 14, texto: '¿Se te puso la piel amarilla?', resumen: 'Piel amarilla' },
  { id: 'ojos', variable: 15, texto: '¿Tienes los ojos rojos?', resumen: 'Ojos rojos' },
  { id: 'convulsiones', variable: 16, texto: '¿Has tenido convulsiones?', resumen: 'Convulsiones' },
  { id: 'respirar', variable: 17, texto: '¿Te cuesta respirar?', resumen: 'Dificultad para respirar' },
];

export const SI = 'si';
export const NO = 'no';
export const NO_SE = 'no_se';

const EDAD_MAXIMA = 200;

/** Lee el JSON exportado y arma el bosque en arreglos planos (rápido de recorrer) */
export function crearMotor(datos) {
  const K = datos.clases.length;
  const arboles = datos.arboles.map((plano) => {
    const feat = [];
    const thr = [];
    const der = [];
    const peso = [];
    const prob = []; // K valores por nodo (solo se usan los de las hojas)
    let i = 0;
    // Construcción recursiva (profundidad <= ~30)
    const leer = () => {
      const n = feat.length;
      const t = plano[i++];
      if (t < 0) {
        const cantidades = new Array(K).fill(0);
        if (t === -9) for (let k = 0; k < K; k++) cantidades[k] = plano[i++];
        else cantidades[-t - 1] = plano[i++];
        const total = cantidades.reduce((a, b) => a + b, 0);
        feat.push(-1); thr.push(0); der.push(-1); peso.push(total);
        for (let k = 0; k < K; k++) prob.push(cantidades[k] / total);
        return total;
      }
      feat.push(t);
      thr.push(t === 0 ? plano[i++] : 0.5);
      der.push(-1); peso.push(0);
      for (let k = 0; k < K; k++) prob.push(0);
      const pIzq = leer();
      der[n] = feat.length;
      const pDer = leer();
      peso[n] = pIzq + pDer;
      return peso[n];
    };
    leer();
    return {
      feat: Int8Array.from(feat),
      thr: Float32Array.from(thr),
      der: Int32Array.from(der),
      peso: Float32Array.from(peso),
      prob: Float32Array.from(prob),
    };
  });

  // Tasas por enfermedad en el entrenamiento, para estimar P(SÍ | enfermedad)
  const entrenamiento = datos.clases.map((c) => datos.entrenamiento[c]);

  /**
   * Probabilidades del bosque para un estado: x[1..17] = 0, 1 o null (desconocido);
   * edad = [desde, hasta) en años.
   */
  const pila = new Int32Array(256);
  const factores = new Float64Array(256);
  function predecir(estado) {
    const acc = new Float64Array(K);
    const { x, edad } = estado;
    const edadMax = edad[1] - 1;
    const edadMin = edad[0];
    for (const a of arboles) {
      const { feat, thr, der, peso, prob } = a;
      let tope = 0;
      pila[0] = 0; factores[0] = 1;
      while (tope >= 0) {
        const n = pila[tope];
        const f = factores[tope--];
        const v = feat[n];
        if (v < 0) {
          const o = n * K;
          for (let k = 0; k < K; k++) acc[k] += f * prob[o + k];
          continue;
        }
        // x <= umbral va a la izquierda (n + 1); la derecha está en der[n].
        // Edad: enteros en [desde, hasta). 1 = izquierda, 0 = derecha, -1 = las dos ramas
        let lado;
        if (v === 0) lado = edadMax <= thr[n] ? 1 : edadMin > thr[n] ? 0 : -1;
        else lado = x[v] === null ? -1 : x[v] <= 0.5 ? 1 : 0;
        if (lado === 1) { pila[++tope] = n + 1; factores[tope] = f; }
        else if (lado === 0) { pila[++tope] = der[n]; factores[tope] = f; }
        else {
          const wi = peso[n + 1];
          const wd = peso[der[n]];
          pila[++tope] = n + 1; factores[tope] = (f * wi) / (wi + wd);
          pila[++tope] = der[n]; factores[tope] = (f * wd) / (wi + wd);
        }
      }
    }
    const total = arboles.length;
    return Array.from(acc, (p) => p / total);
  }

  return { clases: datos.clases, predecir, entrenamiento, K };
}

// ---- Estado de una partida ----

/** Estado del modelo a partir de las respuestas { idPregunta: SI | NO | NO_SE } */
export function estadoDesde(respuestas) {
  const x = new Array(18).fill(null);
  let edad = [0, EDAD_MAXIMA];
  for (const p of PREGUNTAS) {
    const r = respuestas[p.id];
    if (!r || r === NO_SE) continue;
    if (p.variable === 0) edad = cortarEdad(edad, p.edad, r === SI);
    else x[p.variable] = r === SI ? 1 : 0;
  }
  return { x, edad };
}

// Intervalo de edad tras responder: SÍ = dentro del rango, NO = fuera (de un solo lado)
function cortarEdad([desde, hasta], [a, b], dentro) {
  if (dentro) return [Math.max(desde, a), Math.min(hasta, b)];
  if (a <= 0) return [Math.max(desde, b), hasta];       // "menos de 15": NO → 15 o más
  return [desde, Math.min(hasta, a)];                    // "60 o más": NO → menos de 60
}

// Una pregunta de edad ya está decidida si el intervalo actual cae entero dentro o fuera
function edadDecidida([desde, hasta], [a, b]) {
  return (desde >= a && hasta <= b) || hasta <= a || desde >= b;
}

const entropia = (ps) => -ps.reduce((s, p) => (p > 0 ? s + p * Math.log2(p) : s), 0);

/** Ranking [{ indice, clase, probabilidad }] de mayor a menor */
export const ranking = (motor, ps) =>
  ps.map((probabilidad, indice) => ({ indice, clase: motor.clases[indice], probabilidad }))
    .sort((a, b) => b.probabilidad - a.probabilidad);

// P(SÍ | enfermedad) para una pregunta, con el intervalo de edad actual
function probSi(motor, pregunta, k, estado) {
  const e = motor.entrenamiento[k];
  if (pregunta.variable === 0) {
    const [desde, hasta] = estado.edad;
    const [a, b] = pregunta.edad;
    const enRango = e.edades.filter((v) => v >= desde && v < hasta);
    const si = enRango.filter((v) => v >= a && v < b).length;
    return (si + SUAVIZADO) / (enRango.length + 2 * SUAVIZADO);
  }
  const tasa = e.sintomas[pregunta.variable - 1];
  return (tasa * e.n + SUAVIZADO) / (e.n + 2 * SUAVIZADO);
}

// Entropía de las enfermedades EN JUEGO (renormalizadas): las descartadas no cuentan
function entropiaEnJuego(ps, enJuego) {
  const total = enJuego.reduce((t, k) => t + ps[k], 0) || 1;
  return entropia(enJuego.map((k) => ps[k] / total));
}

/**
 * Siguiente paso de la partida. Devuelve las probabilidades, las enfermedades descartadas y,
 * si corresponde seguir, la pregunta que más reduce la entropía esperada entre las que siguen
 * en juego; si no, `terminado` con el motivo.
 *
 * Descarte: una enfermedad queda DESCARTADA si su probabilidad está bajo el umbral ahora Y
 * también estaba bajo el umbral antes de la última respuesta (un solo cambio no alcanza).
 * Se calcula siempre desde las respuestas, así que al VOLVER las que suben vuelven a estar en juego.
 */
export function siguientePaso(motor, respuestas, orden, ajustes = AJUSTES) {
  const estado = estadoDesde(respuestas);
  const ps = motor.predecir(estado);
  const top = ranking(motor, ps);
  const respondidas = orden.length;

  let previas = null;
  if (respondidas > 0) {
    const sinUltima = { ...respuestas };
    delete sinUltima[orden[respondidas - 1]];
    previas = motor.predecir(estadoDesde(sinUltima));
  }
  const descartadas = ps.map((p, k) => k)
    .filter((k) => previas && ps[k] < ajustes.descarte && previas[k] < ajustes.descarte && k !== top[0].indice);
  const enJuego = ps.map((p, k) => k).filter((k) => !descartadas.includes(k));

  const confiado = top[0].probabilidad >= ajustes.umbral
    && top[0].probabilidad - top[1].probabilidad >= ajustes.ventaja;
  const base = { probabilidades: ps, ranking: top, confiado, descartadas };
  if (confiado) return { ...base, terminado: 'confianza' };
  if (enJuego.length === 1) return { ...base, confiado: true, terminado: 'unica' };
  if (respondidas >= ajustes.maximo) return { ...base, terminado: 'maximo' };

  const hActual = entropiaEnJuego(ps, enJuego);
  const totalEnJuego = enJuego.reduce((t, k) => t + ps[k], 0) || 1;
  let mejor = null;
  for (const p of PREGUNTAS) {
    if (respuestas[p.id]) continue;
    if (p.variable === 0 && edadDecidida(estado.edad, p.edad)) continue;
    const pSi = enJuego.reduce((t, k) => t + (ps[k] / totalEnJuego) * probSi(motor, p, k, estado), 0);
    const conSi = motor.predecir(estadoDesde({ ...respuestas, [p.id]: SI }));
    const conNo = motor.predecir(estadoDesde({ ...respuestas, [p.id]: NO }));
    const ganancia = hActual - (pSi * entropiaEnJuego(conSi, enJuego) + (1 - pSi) * entropiaEnJuego(conNo, enJuego));
    if (!mejor || ganancia > mejor.ganancia) mejor = { pregunta: p, ganancia };
  }
  if (!mejor || mejor.ganancia < ajustes.ganancia) return { ...base, terminado: 'sin_preguntas' };
  return { ...base, pregunta: mejor.pregunta, ganancia: mejor.ganancia };
}
