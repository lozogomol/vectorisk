import { useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { Database, FileText } from 'lucide-react';
import { ICONO } from '../presentation/shared/iconos';

export default function TopBarActions() {
  const navigate = useNavigate();
  const { canViewLogsAndBackups } = useAuth();

  const handleLogout = () => {
    try {
      localStorage.removeItem('vectorisk_role');
      localStorage.removeItem('vectorisk_user');
      localStorage.removeItem('vectorisk_token');
    } catch {
      // ignore
    }
    navigate('/');
  };

  return (
    <div className="dashboard-bar-actions dashboard-btn-group" style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
      
      {canViewLogsAndBackups && (
        <>
          <button
            className="dashboard-bar-btn dashboard-bar-backups"
            aria-label="Backups"
            title="Copias de Seguridad (Backups)"
            type="button"
            onClick={() => navigate('/backups')}
          >
            <span className="dashboard-btn-text">BACKUPS</span>
            <Database strokeWidth={ICONO.strokeWidth} size={ICONO.size} />
          </button>

          <button
            className="dashboard-bar-btn dashboard-bar-logs"
            aria-label="Logs"
            title="Bitácora / Logs del Sistema"
            type="button"
            onClick={() => navigate('/logs')}
          >
            <span className="dashboard-btn-text">LOGS</span>
            <FileText strokeWidth={ICONO.strokeWidth} size={ICONO.size} />
          </button>
        </>
      )}

      <button
        className="dashboard-bar-btn dashboard-bar-logout"
        aria-label="Salir"
        title="Cerrar Sesión"
        type="button"
        onClick={handleLogout}
      >
        <span className="dashboard-btn-text">SALIR</span>
      </button>
    </div>
  );
}
