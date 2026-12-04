import { useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { DatabaseBackup, ScrollText } from 'lucide-react';
import { ICONO } from '../presentation/shared/iconos';

export default function TopBarActions() {
  const navigate = useNavigate();
  const { pathname } = useLocation();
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
            className={`dashboard-bar-btn dashboard-bar-backups${pathname.startsWith('/backups') ? ' is-active' : ''}`}
            aria-label="Backups"
            title="Backups"
            type="button"
            onClick={() => navigate('/backups')}
          >
            <DatabaseBackup strokeWidth={ICONO.strokeWidth} size={ICONO.size} aria-hidden="true" />
          </button>

          <button
            className={`dashboard-bar-btn dashboard-bar-logs${pathname.startsWith('/logs') ? ' is-active' : ''}`}
            aria-label="Logs"
            title="Logs"
            type="button"
            onClick={() => navigate('/logs')}
          >
            <ScrollText strokeWidth={ICONO.strokeWidth} size={ICONO.size} aria-hidden="true" />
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
