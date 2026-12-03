import { useState } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import TopBarLeft from './TopBarLeft';
import TopBarActions from './TopBarActions';
import '../presentation/welcome/fondo/fondo.css';
import SpaceGL from '../presentation/welcome/fondo/SpaceGL';

const NAV_ITEMS = [
  { id: 'mapa', label: 'Mapa Geográfico', ruta: '/mapa-geografico' },
  { id: 'vectores', label: 'Clasificación Vectores', ruta: '/clasificacion-vectores' },
  { id: 'enfermedades', label: 'Clasificación Enfermedades', ruta: null },
];

export default function SharedDashboardBar() {
  const navigate = useNavigate();
  const location = useLocation();
  const [menuAbierto, setMenuAbierto] = useState(false);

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
          {NAV_ITEMS.map((item) => {
            const isActive = item.ruta === location.pathname || (item.id === "mapa" && location.pathname.startsWith("/bolivia")) || (item.id === "vectores" && (location.pathname.startsWith("/explorar-vectores") || location.pathname.startsWith("/identificar-vectores")));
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
