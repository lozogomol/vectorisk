import { API_URL as BASE_URL } from '../../../shared/config';

const API_URL = `${BASE_URL}/explorar-vectores/`;
const FALLBACK_URL = `${BASE_URL}/api/vectores/`;

export async function obtenerVectores() {
  try {
    const res = await fetch(API_URL);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    return Array.isArray(data) ? data : (data.results || []);
  } catch (err) {
    try {
      const resFallback = await fetch(FALLBACK_URL);
      if (!resFallback.ok) return [];
      const dataFallback = await resFallback.json();
      return Array.isArray(dataFallback) ? dataFallback : (dataFallback.results || []);
    } catch {
      return [];
    }
  }
}

export async function crearVector(formData) {
  let res;
  try {
    res = await fetch(API_URL, {
      method: 'POST',
      body: formData,
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
  } catch (err) {
    res = await fetch(FALLBACK_URL, {
      method: 'POST',
      body: formData,
    });
  }

  if (!res.ok) {
    const errorText = await res.text().catch(() => '');
    throw new Error(`Error al crear el vector (${res.status}): ${errorText}`);
  }
  return await res.json();
}

export async function actualizarVector(id, formData) {
  if (id === undefined || id === null || id === '' || id === 'null' || id === 'undefined') {
    console.error('Error en actualizarVector: ID de vector inválido:', id);
    throw new Error('Identificador de vector no válido para actualizar');
  }
  const cleanId = String(id).trim();
  const url = `${API_URL}${cleanId}/`;
  const fallbackUrl = `${FALLBACK_URL}${cleanId}/`;

  let res;
  try {
    res = await fetch(url, {
      method: 'PUT',
      body: formData,
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
  } catch (err) {
    res = await fetch(fallbackUrl, {
      method: 'PUT',
      body: formData,
    });
  }

  if (!res.ok) {
    const errorText = await res.text().catch(() => '');
    console.error(`Error al actualizar vector (${res.status}):`, errorText);
    throw new Error(`Error al actualizar el vector (${res.status}): ${errorText}`);
  }
  return await res.json();
}

export async function eliminarVector(id) {
  if (id === undefined || id === null || id === '' || id === 'null' || id === 'undefined') {
    console.error('Error en eliminarVector: ID de vector inválido:', id);
    throw new Error('Identificador de vector no válido para eliminar');
  }
  const cleanId = String(id).trim();
  const url = `${API_URL}${cleanId}/`;
  const fallbackUrl = `${FALLBACK_URL}${cleanId}/`;

  let res;
  try {
    res = await fetch(url, {
      method: 'DELETE',
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
  } catch (err) {
    res = await fetch(fallbackUrl, {
      method: 'DELETE',
    });
  }

  if (!res.ok) {
    const errorText = await res.text().catch(() => '');
    console.error(`Error al eliminar vector (${res.status}):`, errorText);
    throw new Error(`Error al eliminar el vector (${res.status}): ${errorText}`);
  }
  return true;
}
