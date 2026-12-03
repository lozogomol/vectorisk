import { useState } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';

import SharedDashboardBar from '../../shared/SharedDashboardBar';
import './mapa_geografico.css';
import '../welcome/fondo/fondo.css';
import SpaceGL from '../welcome/fondo/SpaceGL';



export default function MapaGeografico() {
  const navigate = useNavigate();
  const abrirBolivia = () => {
    navigate('/bolivia');
  };

  return (
    <div className="dashboard-page">
      <SharedDashboardBar />

      <main className="dashboard-content">
        <div className="dashboard-frame">
          <article
            className="dashboard-bolivia-card"
            onClick={abrirBolivia}
            style={{ cursor: 'pointer' }}
          >
            <SpaceGL seed={0.82} />
            <h3>MAPA BOLIVIA</h3>
          </article>
        </div>
      </main>
    </div>
  );
}






