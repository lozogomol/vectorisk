import { useNavigate } from 'react-router-dom';

import SharedDashboardBar from './SharedDashboardBar';
import SpaceGL from '../presentation/welcome/fondo/SpaceGL';
import '../presentation/dashboard/Dashboard.css';
import '../presentation/welcome/fondo/fondo.css';

/**
 * Página de sección con tarjetas de galaxia lado a lado (separación fina), por ejemplo
 * /clasificacion-vectores y /clasificacion-enfermedades.
 * `tarjetas`: [{ titulo, ruta, semilla }] — semilla es la variación del fondo SpaceGL.
 */
export default function SeccionTarjetas({ tarjetas }) {
  const navigate = useNavigate();

  return (
    <div className="dashboard-page">
      <SharedDashboardBar />

      <main className="dashboard-content">
        <div className="dashboard-frame dashboard-frame-split">
          {tarjetas.map((t) => (
            <article
              key={t.ruta}
              className="dashboard-bolivia-card"
              onClick={() => navigate(t.ruta)}
              style={{ cursor: 'pointer' }}
            >
              <SpaceGL seed={t.semilla} />
              <h3>{t.titulo}</h3>
            </article>
          ))}
        </div>
      </main>
    </div>
  );
}
