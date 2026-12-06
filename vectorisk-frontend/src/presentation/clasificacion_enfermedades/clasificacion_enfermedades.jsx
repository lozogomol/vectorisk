import SeccionTarjetas from '../../shared/SeccionTarjetas';

const TARJETAS = [
  { titulo: 'EXPLORAR ENFERMEDADES', ruta: '/explorar-enfermedades', semilla: 0.82 },
  { titulo: 'IDENTIFICAR ENFERMEDADES', ruta: '/identificar-enfermedades', semilla: 0.41 },
];

export default function ClasificacionEnfermedades() {
  return <SeccionTarjetas tarjetas={TARJETAS} />;
}
