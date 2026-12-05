import './IconoImagen.css';

/**
 * Ícono de "imagen" para el marco de galaxia cuando no hay foto
 * (/explorar-vectores y /identificar-vectores). Mide lo mismo que un botón cuadrado
 * de la columna de la derecha (--alto-barra), trazo fino y blanco semitransparente.
 * `texto`: leyenda pequeña opcional debajo del ícono.
 */
export default function IconoImagen({ texto }) {
  return (
    <div className="vk-icono-imagen">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <rect x="3" y="3" width="18" height="18" vectorEffect="non-scaling-stroke" />
        <circle cx="8.5" cy="8.5" r="1.5" vectorEffect="non-scaling-stroke" />
        <polyline points="21 15 16 10 5 21" vectorEffect="non-scaling-stroke" />
      </svg>
      {texto && <span>{texto}</span>}
    </div>
  );
}
