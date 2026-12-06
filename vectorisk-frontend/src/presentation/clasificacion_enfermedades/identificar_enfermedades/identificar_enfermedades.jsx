import SharedDashboardBar from '../../../shared/SharedDashboardBar';
import '../../dashboard/Dashboard.css';
import './identificar_enfermedades.css';

// Identificar enfermedades: por ahora solo la barra de navegación y el contenedor principal vacío
export default function IdentificarEnfermedades() {
  return (
    <div className="dashboard-page identificar-enfermedades-root">
      <SharedDashboardBar />

      <main className="dashboard-content">
        <div className="dashboard-frame" />
      </main>
    </div>
  );
}
