import { useLayoutEffect, useRef, useState } from 'react';

// Geometría (píxeles reales: el SVG mide lo mismo que la tarjeta, así la letra no se deforma)
const MARGEN_X = 14;       // espacio a los lados para los textos de la primera y la última fase
const Y_LINEA = 16;        // altura de la línea
const R_CIRCULO = 6;
const HUECO = 4;           // separación entre tramos
const ALTO_LINEA = 15;     // alto de cada línea de texto
const SEG_DIBUJO = 0.35;   // segundos que tarda en dibujarse cada tramo
const LETRA_PX = 7.6;      // ancho aproximado de una letra (14px, mayúsculas espaciadas)

const MAX_LINEAS = 2;      // el nombre de la fase ocupa como máximo 2 líneas
// Alto fijo: la tarjeta no crece ni se achica según la enfermedad (2 líneas de nombre + 1 de días)
export const ALTO_SVG = Y_LINEA + R_CIRCULO + 10 + (MAX_LINEAS + 1) * ALTO_LINEA + 2;

// Parte el nombre en líneas que quepan en el ancho del tramo, sin cortar palabras; si no entra
// en MAX_LINEAS, la última termina en "…"
function partir(texto, ancho) {
  const maximo = Math.max(6, Math.floor(ancho / LETRA_PX));
  const lineas = [];
  String(texto ?? '').toUpperCase().split(' ').filter(Boolean).forEach((p) => {
    const ultima = lineas[lineas.length - 1];
    if (ultima && `${ultima} ${p}`.length <= maximo) lineas[lineas.length - 1] = `${ultima} ${p}`;
    else lineas.push(p);
  });
  if (lineas.length > MAX_LINEAS) {
    const resto = lineas.slice(MAX_LINEAS - 1).join(' ');
    lineas.length = MAX_LINEAS - 1;
    lineas.push(`${resto.slice(0, Math.max(1, maximo - 1))}…`);
  }
  return lineas.map((l) => (l.length > maximo ? `${l.slice(0, Math.max(1, maximo - 1))}…` : l));
}

// Días de la fase: "7 – 14 DÍAS", "7 DÍAS" o "AÑOS"
const textoDias = (duracion) => {
  const d = String(duracion ?? '').trim().toUpperCase();
  if (!d) return '';
  return /^\d+(\s*[–-]\s*\d+)?$/.test(d) ? `${d} DÍAS` : d;
};

/**
 * LÍNEA DE TIEMPO de la enfermedad: un tramo por fase, con su círculo, el nombre debajo y la
 * duración aproximada. El ancho de cada tramo es proporcional al logaritmo de su duración
 * (así se ven todas, aunque una dure días y otra años). Se dibuja al entrar; clic → onSeleccionar(i).
 */
export default function LineaTiempo({ fases, seleccion, onSeleccionar }) {
  const ref = useRef(null);
  const [ancho, setAncho] = useState(0);

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    const medir = () => setAncho(el.clientWidth);
    medir();
    const observador = new ResizeObserver(medir);
    observador.observe(el);
    return () => observador.disconnect();
  }, []);

  // Cada tramo mide al menos lo que su palabra más larga; el resto se reparte en proporción
  // al logaritmo de la duración. Si no entra en la tarjeta, la línea se desplaza de lado.
  const pesos = fases.map((f) => Math.log10((Number(f.dias) || 1) + 1) + 0.6);
  const total = pesos.reduce((a, b) => a + b, 0) || 1;
  const minimos = fases.map((f) => Math.max(4, ...`${f.nombre ?? ''} ${textoDias(f.duracion)}`.split(' ').map((p) => p.length)) * LETRA_PX + 10);
  const sumaMinimos = minimos.reduce((a, b) => a + b, 0);
  const disponible = Math.max(0, ancho - 2 * MARGEN_X - HUECO * (fases.length - 1));
  const sobrante = Math.max(0, disponible - sumaMinimos);
  let x = MARGEN_X;
  const tramos = fases.map((f, i) => {
    const largo = minimos[i] + (pesos[i] / total) * sobrante;
    const tramo = {
      ...f, xa: x, xb: x + largo, centro: x + largo / 2,
      lineas: partir(f.nombre, largo), dias: textoDias(f.duracion),
    };
    x += largo + HUECO;
    return tramo;
  });
  const anchoSvg = Math.max(ancho, x - HUECO + MARGEN_X);
  const alto = ALTO_SVG;

  return (
    <div ref={ref} className="exe-linea-tiempo" style={{ height: ALTO_SVG }}>
      {ancho > 0 && (
        <svg width={anchoSvg} height={alto} viewBox={`0 0 ${anchoSvg} ${alto}`} role="group" aria-label="Fases de la enfermedad">
          {tramos.map((t, i) => {
            const yTexto = Y_LINEA + R_CIRCULO + 10 + ALTO_LINEA - 4;
            return (
              <g
                key={i}
                className={`exe-fase${seleccion === i ? ' is-seleccionada' : ''}`}
                style={{ '--retraso': `${i * SEG_DIBUJO}s` }}
                role="button"
                tabIndex={0}
                aria-pressed={seleccion === i}
                aria-label={`${t.nombre}: ${t.duracion}`}
                onClick={() => onSeleccionar(i)}
                onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onSeleccionar(i); } }}
              >
                {/* zona de clic: todo el tramo, con sus textos */}
                <rect className="exe-fase-zona" x={t.xa} y={0} width={t.xb - t.xa} height={alto} />
                <line className="exe-fase-linea" x1={t.xa} y1={Y_LINEA} x2={t.xb} y2={Y_LINEA} pathLength="1" />
                <circle className="exe-fase-circulo" cx={t.centro} cy={Y_LINEA} r={R_CIRCULO} />
                <text className="exe-fase-texto" x={t.centro} y={yTexto} textAnchor="middle">
                  {t.lineas.map((l, k) => <tspan key={k} x={t.centro} dy={k === 0 ? 0 : ALTO_LINEA}>{l}</tspan>)}
                  {t.dias && <tspan className="exe-fase-duracion" x={t.centro} dy={ALTO_LINEA}>{t.dias}</tspan>}
                </text>
              </g>
            );
          })}
        </svg>
      )}
    </div>
  );
}
