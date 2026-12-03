import { useNavigate } from 'react-router-dom';
import { LayoutGrid, User } from 'lucide-react';
import { ICONO } from '../presentation/shared/iconos';

export default function TopBarLeft() {
  const navigate = useNavigate();

  return (
    <div className="top-bar-left dashboard-btn-group" style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
      <button
        type="button"
        className="dashboard-bar-btn"
        title="Menú"
        onClick={() => navigate('/dashboard')}
      >
        <LayoutGrid strokeWidth={ICONO.strokeWidth} size={ICONO.size} />
        <span className="dashboard-btn-text-right">MENU</span>
      </button>

      <button
        type="button"
        className="dashboard-bar-btn"
        title="Mi Perfil"
        onClick={() => navigate('/perfil')}
      >
        <User strokeWidth={ICONO.strokeWidth} size={ICONO.size} />
        <span className="dashboard-btn-text-right">PERFIL</span>
      </button>
    </div>
  );
}
