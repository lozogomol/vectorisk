// URL del backend: en Render viene de VITE_API_URL; en local, localhost.
export const API_URL = (import.meta.env.VITE_API_URL || 'http://localhost:8000').replace(/\/+$/, '');

// Cabecera con el token de sesión que entrega el login (rutas protegidas).
export function cabeceraAuth() {
  const token = localStorage.getItem('vectorisk_token');
  return token ? { Authorization: `Bearer ${token}` } : {};
}
