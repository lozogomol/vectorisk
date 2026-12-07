import colorConfianza from './colorConfianza';

/**
 * Esfera de respaldo hecha solo con CSS (gradientes y animaciones suaves), con los mismos estados
 * que EsferaGL: se usa si el navegador no tiene WebGL o si el usuario pidió menos movimiento
 * (prefers-reduced-motion; en ese caso el CSS además quita las animaciones).
 */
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
