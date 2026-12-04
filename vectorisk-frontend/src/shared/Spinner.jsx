import './Spinner.css';

/**
 * Spinner de carga único de la app: círculo fino con un segmento dorado girando.
 * Sin texto visible (solo aria-label para lectores de pantalla).
 * `capa`: ocupa todo su contenedor posicionado y queda justo en el centro.
 * `claro`: aro de fondo azul suave, para usarlo sobre fondo blanco.
 */
export default function Spinner({ capa = false, claro = false }) {
  const circulo = <div className="vk-spinner" />;
  if (!capa) {
    return <div className={`vk-spinner-solo${claro ? ' vk-spinner-claro' : ''}`} role="status" aria-label="Cargando">{circulo}</div>;
  }
  return <div className={`vk-spinner-capa${claro ? ' vk-spinner-claro' : ''}`} role="status" aria-label="Cargando">{circulo}</div>;
}
