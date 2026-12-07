import { Suspense, lazy } from 'react';
import { BrowserRouter, Routes, Route } from 'react-router-dom';

import ErrorBoundary from '../shared/ErrorBoundary';
import Spinner from '../shared/Spinner';

import Welcome from '../presentation/welcome/Welcome';
import Acceso from '../presentation/acceso/acceso';
import Registro from '../presentation/registro/registro';
import Dashboard from '../presentation/dashboard/Dashboard';
import MapaGeografico from '../presentation/mapa_geografico/mapa_geografico';
import Bolivia from '../presentation/mapa_geografico/bolivia/bolivia';

import ClasificacionVectores from '../presentation/clasificacion_vectores/clasificacion_vectores';
import ExplorarVectores from '../presentation/clasificacion_vectores/explorar_vectores/explorar_vectores';
import IdentificarVectores from '../presentation/clasificacion_vectores/identificar_vectores/identificar_vectores';
import ClasificacionEnfermedades from '../presentation/clasificacion_enfermedades/clasificacion_enfermedades';
import ExplorarEnfermedades from '../presentation/clasificacion_enfermedades/explorar_enfermedades/explorar_enfermedades';
import Backups from '../presentation/backups/backups';
import Perfil from '../presentation/perfil/perfil';
import Logs from '../presentation/logs/logs';

// Identificar enfermedades se descarga aparte (three.js, framer-motion y el modelo): no pesa en el resto
const IdentificarEnfermedades = lazy(() => import('../presentation/clasificacion_enfermedades/identificar_enfermedades/identificar_enfermedades'));
const cargandoPagina = <div style={{ position: 'relative', height: '100vh' }}><Spinner capa claro /></div>;

export default function AppRoutes() {
  return (
    <BrowserRouter>
      {/* Si una página falla: mensaje con el estilo del sistema en vez de la pantalla en blanco */}
      <ErrorBoundary>
      <Routes>
        <Route path="/" element={<Welcome />} />
        <Route path="/acceso" element={<Acceso />} />
        <Route path="/registro" element={<Registro />} />
        <Route path="/dashboard" element={<Dashboard />} />
        <Route path="/mapa-geografico" element={<MapaGeografico />} />
        <Route path="/bolivia" element={<Bolivia />} />
        <Route path="/clasificacion-vectores" element={<ClasificacionVectores />} />
        <Route path="/explorar-vectores" element={<ExplorarVectores />} />
        <Route path="/identificar-vectores" element={<IdentificarVectores />} />
        <Route path="/clasificacion-enfermedades" element={<ClasificacionEnfermedades />} />
        <Route path="/explorar-enfermedades" element={<ExplorarEnfermedades />} />
        <Route path="/identificar-enfermedades" element={<Suspense fallback={cargandoPagina}><IdentificarEnfermedades /></Suspense>} />
        <Route path="/backups" element={<Backups />} />
        <Route path="/perfil" element={<Perfil />} />
        <Route path="/logs" element={<Logs />} />
      </Routes>
      </ErrorBoundary>
    </BrowserRouter>
  );
}
