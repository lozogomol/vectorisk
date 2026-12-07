import './Dona.css';

const porcentaje = (p) => `${Math.round(p * 100)} %`;

/**
 * Gráfica circular (anillo) en SVG: porcentaje grande al centro y nombre debajo.
 * pathLength=100 hace que el trazo lleno sea directamente el porcentaje.
 * La usan /identificar-vectores y /identificar-enfermedades.
 */
export function Dona({ probabilidad, nombre, titulo, primera, retraso }) {
  const lleno = Math.max(0, Math.min(1, probabilidad)) * 100;
  return (
    <figure className={`idv-dona idv-aparece${primera ? ' is-primera' : ''}`} style={{ '--retraso': `${retraso}ms` }} title={titulo}>
      <div className="idv-dona-anillo">
        <svg viewBox="0 0 100 100" aria-hidden="true">
          <circle className="idv-dona-pista" cx="50" cy="50" r="42" pathLength="100" />
          <circle className="idv-dona-lleno" cx="50" cy="50" r="42" pathLength="100" style={{ strokeDashoffset: 100 - lleno }} />
        </svg>
        <strong>{porcentaje(probabilidad)}</strong>
      </div>
      <figcaption>{nombre}</figcaption>
    </figure>
  );
}

/**
 * Podio de las 3 más probables en el orden 2 · 1 · 3: la primera al centro, más grande y en dorado.
 * `items` va ordenado de mayor a menor: [{ clave, probabilidad, nombre, titulo }]
 */
export default function PodioDonas({ items }) {
  const tres = items.slice(0, 3);
  return (
    <div className="idv-donas">
      {[1, 0, 2].map((puesto) => tres[puesto] && (
        <Dona
          key={tres[puesto].clave}
          probabilidad={tres[puesto].probabilidad}
          nombre={tres[puesto].nombre}
          titulo={tres[puesto].titulo}
          primera={puesto === 0}
          retraso={puesto * 120}
        />
      ))}
    </div>
  );
}
