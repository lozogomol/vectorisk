import SharedDashboardBar from '../../../shared/SharedDashboardBar';
import '../../dashboard/Dashboard.css';
import './explorar_enfermedades.css';

// Explorar enfermedades: por ahora solo la barra de navegación y el contenedor principal vacío
export default function ExplorarEnfermedades() {
  return (
    <div className="dashboard-page explorar-enfermedades-root">
      <SharedDashboardBar />

      <main className="dashboard-content">
        <div className="dashboard-frame" />
      </main>
    </div>
  );
}
