import { ESFERA, hexARgb } from '../../welcome/fondo/colores';

/**
 * Esfera de respaldo hecha solo con CSS (gradientes y animaciones suaves), con los mismos estados
 * que EsferaGL: se usa si el navegador no tiene WebGL o si el usuario pidió menos movimiento
 * (prefers-reduced-motion; en ese caso el CSS además quita las animaciones).
 */
const mezclar = (a, b, t) => a.map((v, i) => Math.round(v + (b[i] - v) * t));

// Mismo recorrido de color que la esfera 3D: azul eléctrico → dorado → color del riesgo
function colorConfianza(confianza, riesgo) {
  const dorado = hexARgb(ESFERA.dorado);
  if (confianza < 0.5) return mezclar(hexARgb(ESFERA.electrico), dorado, confianza / 0.5);
  return mezclar(dorado, hexARgb(riesgo || ESFERA.dorado), (confianza - 0.5) / 0.5);
}

export default function EsferaCSS({ estado, confianza, riesgo }) {
  const interior = colorConfianza(confianza, riesgo).join(', ');
  return (
    <div
      className={`ide-esfera-css is-${estado}`}
      style={{ '--ide-interior': interior, '--ide-confianza': confianza }}
      aria-hidden="true"
    >
      <div className="ide-esfera-css-halo" />
      <div className="ide-esfera-css-cuerpo">
        <div className="ide-esfera-css-nebulosa" />
        <div className="ide-esfera-css-nebulosa is-segunda" />
        <div className="ide-esfera-css-brillo" />
      </div>
      <div className="ide-esfera-css-polvo" />
    </div>
  );
}
