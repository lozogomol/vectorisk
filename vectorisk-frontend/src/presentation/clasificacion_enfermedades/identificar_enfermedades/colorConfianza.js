import { ESFERA, hexARgb } from '../../welcome/fondo/colores';

/**
 * Color según la confianza (0..1), el mismo recorrido que la esfera 3D:
 * azul eléctrico → dorado → color del riesgo de la enfermedad (o dorado si no tiene).
 * Devuelve [r, g, b] de 0 a 255. Lo usan la esfera CSS y el anillo de confianza.
 */
const mezclar = (a, b, t) => a.map((v, i) => Math.round(v + (b[i] - v) * t));

export default function colorConfianza(confianza, riesgo) {
  const dorado = hexARgb(ESFERA.dorado);
  if (confianza < 0.5) return mezclar(hexARgb(ESFERA.electrico), dorado, confianza / 0.5);
  return mezclar(dorado, hexARgb(riesgo || ESFERA.dorado), (confianza - 0.5) / 0.5);
}
