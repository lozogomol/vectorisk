import './IconoImagen.css';

/**
 * Ícono de "imagen" para el marco de galaxia cuando no hay foto
 * (/explorar-vectores y /identificar-vectores). Mismo tamaño y trazo que los íconos de los
 * botones cuadrados de la derecha; blanco, y dorado al pasar el mouse por el marco.
 */
export default function IconoImagen() {
  return (
    <span className="vk-icono-imagen" aria-hidden="true">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <rect x="3" y="3" width="18" height="18" rx="2" ry="2" />
        <circle cx="8.5" cy="8.5" r="1.5" />
        <polyline points="21 15 16 10 5 21" />
      </svg>
    </span>
  );
}
