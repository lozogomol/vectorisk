import { API_URL, cabeceraAuth } from '../../../shared/config';

const URL_ENFERMEDADES = `${API_URL}/enfermedades/`;

// Mensaje claro según la respuesta del backend (401 sin sesión, 403 sin permiso, 400 datos)
async function revisar(res, accion) {
  if (res.ok) return res.status === 204 ? true : res.json();
  let detalle = '';
  try {
    const datos = await res.json();
    detalle = datos.detail || Object.entries(datos).map(([campo, error]) => `${campo}: ${[].concat(error).join(' ')}`).join(' · ');
  } catch { /* sin cuerpo */ }
  const error = new Error(detalle || `No se pudo ${accion} (${res.status}).`);
  error.status = res.status;
  throw error;
}

const pedir = (url, metodo = 'GET', datos) => fetch(url, {
  method: metodo,
  headers: { ...cabeceraAuth(), ...(datos ? { 'Content-Type': 'application/json' } : {}) },
  body: datos ? JSON.stringify(datos) : undefined,
});

export const obtenerEnfermedades = async () => revisar(await pedir(URL_ENFERMEDADES), 'cargar las enfermedades');
export const crearEnfermedad = async (datos) => revisar(await pedir(URL_ENFERMEDADES, 'POST', datos), 'crear la enfermedad');
export const actualizarEnfermedad = async (id, datos) => revisar(await pedir(`${URL_ENFERMEDADES}${id}/`, 'PUT', datos), 'guardar los cambios');
export const eliminarEnfermedad = async (id) => revisar(await pedir(`${URL_ENFERMEDADES}${id}/`, 'DELETE'), 'eliminar la enfermedad');
