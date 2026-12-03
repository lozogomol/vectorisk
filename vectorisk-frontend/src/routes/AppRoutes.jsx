import { BrowserRouter, Routes, Route } from 'react-router-dom';

import Welcome from '../presentation/welcome/Welcome';
import Acceso from '../presentation/acceso/acceso';
import Registro from '../presentation/registro/registro';
import Dashboard from '../presentation/dashboard/Dashboard';
import MapaGeografico from '../presentation/mapa_geografico/mapa_geografico';
import Bolivia from '../presentation/mapa_geografico/bolivia/bolivia';

import ClasificacionVectores from '../presentation/clasificacion_vectores/clasificacion_vectores';
import ExplorarVectores from '../presentation/clasificacion_vectores/explorar_vectores/explorar_vectores';
import IdentificarVectores from '../presentation/clasificacion_vectores/identificar_vectores/identificar_vectores';
import Backups from '../presentation/backups/backups';
import Perfil from '../presentation/perfil/perfil';
import Logs from '../presentation/logs/logs';

export default function AppRoutes() {
  return (
    <BrowserRouter>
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
        <Route path="/backups" element={<Backups />} />
        <Route path="/perfil" element={<Perfil />} />
        <Route path="/logs" element={<Logs />} />
      </Routes>
    </BrowserRouter>
  );
}
