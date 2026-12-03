import { useState } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';

import SharedDashboardBar from '../../shared/SharedDashboardBar';
import '../dashboard/Dashboard.css';
import '../welcome/fondo/fondo.css';
import SpaceGL from '../welcome/fondo/SpaceGL';



export default function ClasificacionVectores() {
  const navigate = useNavigate();
  const location = useLocation();
  const abrirExplorar = () => {
    navigate('/explorar-vectores');
  };

  const abrirIdentificar = () => {
    navigate('/identificar-vectores');
  };

  return (
    <div className="dashboard-page">
      <SharedDashboardBar />

      <main className="dashboard-content">
        <div className="dashboard-frame dashboard-frame-split">
          <article
            className="dashboard-bolivia-card"
            onClick={abrirExplorar}
            style={{ cursor: 'pointer' }}
          >
            <SpaceGL seed={0.82} />
            <h3>EXPLORAR VECTORES</h3>
          </article>

          <article
            className="dashboard-bolivia-card"
            onClick={abrirIdentificar}
            style={{ cursor: 'pointer' }}
          >
            <SpaceGL seed={0.41} />
            <h3>IDENTIFICAR VECTORES</h3>
          </article>
        </div>
      </main>
    </div>
  );
}





