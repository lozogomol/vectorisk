import { useEffect, useRef, useState } from 'react';
import { Bug, Droplet, User, Thermometer, HeartPulse, RefreshCw, Microscope, PawPrint, Rat, House, Baby, Bone, TreePalm, Worm, Eye } from 'lucide-react';

// Íconos de línea de cada etapa (claves usadas en shared/catalogoEnfermedades.js)
export const ICONOS_CICLO = {
  insecto: Bug, gota: Droplet, persona: User, agudo: Thermometer, cronico: HeartPulse, ciclo: RefreshCw,
  microbio: Microscope, animal: PawPrint, rata: Rat, casa: House, bebe: Baby, hueso: Bone, arbol: TreePalm,
  gusano: Worm, ojo: Eye,
};

// Geometría del diagrama (unidades del viewBox)
const R = 140;          // radio del círculo de etapas
const R_NODO = 32;      // radio de cada etapa
const R_TEXTO = 188;    // distancia del texto al centro
const LARGO_LINEA = 13; // caracteres por línea del texto de cada etapa
const ALTO_LINEA = 19;
const SEG_POR_ETAPA = 1.8; // segundos que tarda el punto en pasar de una etapa a la siguiente

// Texto de la etapa en líneas cortas (sin cortar palabras), para que el diagrama sea angosto
function partir(texto) {
  const lineas = [];
  texto.replace(/\n/g, ' ').split(' ').filter(Boolean).forEach((p) => {
    const ultima = lineas[lineas.length - 1];
    if (ultima && `${ultima} ${p}`.length <= LARGO_LINEA) lineas[lineas.length - 1] = `${ultima} ${p}`;
    else lineas.push(p);
  });
  return lineas;
}

const punto = (angulo, radio) => [Math.cos(angulo) * radio, Math.sin(angulo) * radio];
const anguloDe = (i, n) => -Math.PI / 2 + (i * 2 * Math.PI) / n;

/**
 * Vista A: ciclo de transmisión. Etapas alrededor de un círculo con flechas curvas;
 * un punto dorado recorre el ciclo y cada etapa se ilumina cuando pasa por ella.
 * Al hacer clic en una etapa queda seleccionada y se avisa con onSeleccionar(indice).
 */
export default function VistaCiclo({ etapas, seleccion, onSeleccionar }) {
  const n = etapas.length;
  const refPunto = useRef(null);
  const [encendida, setEncendida] = useState(null);

  // Punto que recorre el ciclo: se mueve directo en el DOM (sin volver a dibujar React en cada cuadro)
  useEffect(() => {
    if (!n) return undefined;
    const reducido = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const periodo = n * SEG_POR_ETAPA * 1000;
    const margen = (R_NODO + 6) / R; // ángulo en el que el punto "toca" una etapa
    let inicio = null;
    let ultima = null;
    let id;
    const cuadro = (t) => {
      if (inicio === null) inicio = t;
      const fraccion = reducido ? 0 : ((t - inicio) % periodo) / periodo;
      const angulo = -Math.PI / 2 + fraccion * 2 * Math.PI;
      const [x, y] = punto(angulo, R);
      if (refPunto.current) {
        refPunto.current.setAttribute('cx', x.toFixed(2));
        refPunto.current.setAttribute('cy', y.toFixed(2));
      }
      // Etapa más cercana al punto
      const relativo = (fraccion * n) % n;
      const cercana = Math.round(relativo) % n;
      const distancia = Math.abs(relativo - Math.round(relativo)) * ((2 * Math.PI) / n);
      const actual = distancia < margen ? cercana : null;
      if (actual !== ultima) { ultima = actual; setEncendida(actual); }
      if (!reducido) id = requestAnimationFrame(cuadro);
    };
    id = requestAnimationFrame(cuadro);
    return () => cancelAnimationFrame(id);
  }, [n]);

  if (!n) return null;
  const hueco = (R_NODO + 10) / R; // las flechas empiezan y terminan fuera de las etapas

  return (
    <svg className="exe-vista exe-ciclo" viewBox="-300 -265 600 525" role="group" aria-label="Ciclo de transmisión">
      <defs>
        <marker id="exe-flecha" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
          <path d="M1,1 L9,5 L1,9" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
        </marker>
      </defs>

      {/* Flechas curvas entre etapas */}
      <g className="exe-ciclo-flechas">
        {etapas.map((_, i) => {
          const [x1, y1] = punto(anguloDe(i, n) + hueco, R);
          const [x2, y2] = punto(anguloDe(i + 1, n) - hueco, R);
          return <path key={i} d={`M${x1},${y1} A${R},${R} 0 0 1 ${x2},${y2}`} markerEnd="url(#exe-flecha)" />;
        })}
      </g>

      {/* Punto dorado que recorre el ciclo */}
      <circle ref={refPunto} className="exe-ciclo-punto" r="6" cx="0" cy={-R} />

      {/* Etapas: ícono + texto corto; clic para ver la explicación */}
      {etapas.map((etapa, i) => {
        const a = anguloDe(i, n);
        const [x, y] = punto(a, R);
        const [tx, ty] = punto(a, R_TEXTO);
        const lineas = partir(etapa.texto);
        const ancla = tx > 20 ? 'start' : tx < -20 ? 'end' : 'middle';
        // Bloque de texto centrado verticalmente en su punto; arriba y abajo se aleja del ícono
        let y0 = ty - ((lineas.length - 1) * ALTO_LINEA) / 2 + 6;
        if (Math.abs(tx) <= 20) y0 = ty < 0 ? ty - (lineas.length - 1) * ALTO_LINEA : ty + 12;
        const Icono = ICONOS_CICLO[etapa.icono] || RefreshCw;
        const clases = `exe-etapa${seleccion === i ? ' is-seleccionada' : ''}${encendida === i ? ' is-encendida' : ''}`;
        return (
          <g
            key={i}
            className={clases}
            role="button"
            tabIndex={0}
            aria-pressed={seleccion === i}
            aria-label={etapa.texto.replace('\n', ' ')}
            onClick={() => onSeleccionar(i)}
            onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onSeleccionar(i); } }}
          >
            <circle className="exe-etapa-nodo" cx={x} cy={y} r={R_NODO} />
            <Icono x={x - 14} y={y - 14} size={28} strokeWidth={1.5} />
            <text x={tx} y={y0} textAnchor={ancla}>
              {lineas.map((l, k) => <tspan key={k} x={tx} dy={k === 0 ? 0 : ALTO_LINEA}>{l}</tspan>)}
            </text>
          </g>
        );
      })}
    </svg>
  );
}
