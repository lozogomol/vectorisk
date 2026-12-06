import { useState } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import TopBarLeft from './TopBarLeft';
import TopBarActions from './TopBarActions';
import '../presentation/welcome/fondo/fondo.css';
import SpaceGL from '../presentation/welcome/fondo/SpaceGL';
import { useAuth } from '../contexts/AuthContext';

const NAV_ITEMS = [
  { id: 'mapa', label: 'Mapa Geográfico', ruta: '/mapa-geografico' },
  { id: 'vectores', label: 'Clasificación Vectores', ruta: '/clasificacion-vectores' },
  { id: 'enfermedades', label: 'Clasificación Enfermedades', ruta: '/clasificacion-enfermedades' },
  // Solo para el SUPER_ADMIN
  { id: 'logs', label: 'Logs', ruta: '/logs', soloSuperAdmin: true },
  { id: 'backups', label: 'Backups', ruta: '/backups', soloSuperAdmin: true },
];

export default function SharedDashboardBar() {
  const navigate = useNavigate();
  const location = useLocation();
  const [menuAbierto, setMenuAbierto] = useState(false);
  const { canViewLogsAndBackups } = useAuth();

  const seleccionar = (item) => {
    setMenuAbierto(false);
    if (item.ruta) navigate(item.ruta);
  };

  return (
    <>
      <header className="dashboard-bar">
        <SpaceGL seed={0.37} />
        {/* LADO IZQUIERDO: Navegación + Mi Perfil + Dashboard */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          <TopBarLeft />
        </div>

        {/* CENTRO: Módulos (Mapa, Vectores, Enfermedades) */}
        <nav className={`dashboard-bar-nav${menuAbierto ? ' is-open' : ''}`}>
          {NAV_ITEMS.filter((item) => !item.soloSuperAdmin || canViewLogsAndBackups).map((item) => {
            const isActive = item.ruta === location.pathname || (item.id === "mapa" && location.pathname.startsWith("/bolivia")) || (item.id === "vectores" && (location.pathname.startsWith("/explorar-vectores") || location.pathname.startsWith("/identificar-vectores"))) || (item.id === "enfermedades" && (location.pathname.startsWith("/explorar-enfermedades") || location.pathname.startsWith("/identificar-enfermedades")));
            return (
              <button
                key={item.id}
                type="button"
                className={`dashboard-bar-link${isActive ? ' is-active' : ''}`}
                onClick={() => seleccionar(item)}
                style={isActive ? { color: 'var(--texto-acento)' } : {}}
              >
                {item.label}
              </button>
            );
          })}
        </nav>

        {/* LADO DERECHO: Roles, Logs, Backups, Botón Salir */}
        <div style={{ display: 'flex', alignItems: 'center' }}>
          <TopBarActions />
        </div>
      </header>
    </>
  );
}
