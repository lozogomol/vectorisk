import { useState } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';

import SharedDashboardBar from '../../shared/SharedDashboardBar';
import './Dashboard.css';
import '../welcome/fondo/fondo.css';
import SpaceGL from '../welcome/fondo/SpaceGL';



export default function Dashboard() {
  const navigate = useNavigate();
  return (
    <div className="dashboard-page">
      <SharedDashboardBar />
 
      <main className="dashboard-content">
        <div className="dashboard-frame">
          <article className="dashboard-bolivia-card" style={{ cursor: 'default' }}>
            <SpaceGL seed={0.82} />
          </article>
        </div>
      </main>
    </div>
  );
}





