import { useNavigate } from 'react-router-dom';

export default function TopBarActions() {
  const navigate = useNavigate();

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
