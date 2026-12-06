// Geometría de la línea de tiempo (unidades del viewBox)
const ANCHO = 640;
const ALTO = 420;
const X0 = 40;
const X1 = ANCHO - 40;
const Y = ALTO / 2;
const HUECO = 6;             // separación entre fases
const SEG_DIBUJO = 0.45;     // segundos que tarda en dibujarse cada fase
const LARGO_LINEA = 12;      // caracteres por línea en el nombre de la fase

// Parte el nombre en líneas cortas, sin cortar palabras
function partir(texto) {
  const lineas = [];
  texto.toUpperCase().split(' ').forEach((p) => {
    const ultima = lineas[lineas.length - 1];
    if (ultima && `${ultima} ${p}`.length <= LARGO_LINEA) lineas[lineas.length - 1] = `${ultima} ${p}`;
    else lineas.push(p);
  });
  return lineas;
}

/**
 * Vista C: fases de la enfermedad en el cuerpo, en una línea horizontal.
 * El ancho de cada fase es proporcional al logaritmo de su duración (así se ven todas,
 * aunque una dure días y otra años). Se dibuja al entrar; clic en una fase → onSeleccionar(indice).
 */
export default function VistaTiempo({ fases, seleccion, onSeleccionar }) {
  if (!fases.length) return null;
  const pesos = fases.map((f) => Math.log10((f.dias || 1) + 1) + 0.6);
  const total = pesos.reduce((a, b) => a + b, 0);
  const disponible = X1 - X0 - HUECO * (fases.length - 1);
  let x = X0;
  const tramos = fases.map((f, i) => {
    const ancho = (pesos[i] / total) * disponible;
    const tramo = { ...f, xa: x, xb: x + ancho };
    x += ancho + HUECO;
    return tramo;
  });

  return (
    <svg className="exe-vista exe-tiempo" viewBox={`0 0 ${ANCHO} ${ALTO}`} role="group" aria-label="Fases de la enfermedad en el cuerpo">
      {tramos.map((t, i) => {
        const arriba = i % 2 === 0; // las etiquetas se alternan arriba y abajo para que no se encimen
        const centro = (t.xa + t.xb) / 2;
        const lineas = partir(t.nombre);
        const altoLinea = 21;
        const yNombre = arriba ? Y - 36 - (lineas.length - 1) * altoLinea - 26 : Y + 50;
        const yDuracion = arriba ? Y - 32 : Y + 50 + lineas.length * altoLinea + 6;
        return (
          <g
            key={t.nombre}
            className={`exe-fase${seleccion === i ? ' is-seleccionada' : ''}`}
            style={{ '--retraso': `${i * SEG_DIBUJO}s` }}
            role="button"
            tabIndex={0}
            aria-pressed={seleccion === i}
            aria-label={`${t.nombre}: ${t.duracion}`}
            onClick={() => onSeleccionar(i)}
            onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onSeleccionar(i); } }}
          >
            {/* Zona de clic generosa alrededor de la fase */}
            <rect className="exe-fase-zona" x={t.xa} y={Y - 130} width={t.xb - t.xa} height={260} />
            <line className="exe-fase-linea" x1={t.xa} y1={Y} x2={t.xb} y2={Y} pathLength="1" />
            <line className="exe-fase-guia" x1={centro} y1={arriba ? Y - 24 : Y + 10} x2={centro} y2={arriba ? Y - 10 : Y + 24} />
            <text className="exe-fase-nombre" x={centro} y={yNombre} textAnchor="middle">
              {lineas.map((l, k) => <tspan key={k} x={centro} dy={k === 0 ? 0 : altoLinea}>{l}</tspan>)}
            </text>
            <text className="exe-fase-duracion" x={centro} y={yDuracion} textAnchor="middle">{t.duracion}</text>
          </g>
        );
      })}
    </svg>
  );
}
