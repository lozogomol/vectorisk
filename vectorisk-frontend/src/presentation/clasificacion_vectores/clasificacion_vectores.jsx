import SeccionTarjetas from '../../shared/SeccionTarjetas';

const TARJETAS = [
  { titulo: 'EXPLORAR VECTORES', ruta: '/explorar-vectores', semilla: 0.82 },
  { titulo: 'IDENTIFICAR VECTORES', ruta: '/identificar-vectores', semilla: 0.41 },
];

export default function ClasificacionVectores() {
  return <SeccionTarjetas tarjetas={TARJETAS} />;
}
