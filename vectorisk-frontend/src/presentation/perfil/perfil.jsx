import { useState } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';

import SharedDashboardBar from '../../shared/SharedDashboardBar';
import '../acceso/acceso.css';
import '../dashboard/Dashboard.css';

export default function Perfil() {
  const navigate = useNavigate();
  // Este es un mockup para la vista del perfil (cambiar nombre y contraseña)
  const [formData, setFormData] = useState({
    nombre: 'Usuario Actual', // Idealmente usar datos de sesión real
    password: '',
    confirm_password: ''
  });
  const [mensaje, setMensaje] = useState(null);

  const handleChange = (e) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (formData.password !== formData.confirm_password) {
      setMensaje({ tipo: 'error', texto: 'Las contraseñas no coinciden.' });
      return;
    }
    setMensaje({ tipo: 'exito', texto: 'Perfil actualizado exitosamente (Mock).' });
  };

  return (
    <div className="dashboard-page">
      <header className="dashboard-bar">
        <TopBarLeft />
        
        <div className="dashboard-bar-nav" style={{ flex: 1, display: 'flex', justifyContent: 'center' }}>
          <span style={{ fontWeight: 'bold', color: 'var(--endeavour-900)' }}>MI PERFIL</span>
        </div>

        <TopBarActions />
      </header>

      <main className="dashboard-content" style={{ display: 'flex', justifyContent: 'center', alignItems: 'center' }}>
        <div className="acceso-frame">
          <h1 className="acceso-title">Mi Perfil</h1>

          {mensaje && (
            <div className="acceso-error" style={{ color: mensaje.tipo === 'exito' ? 'green' : '#dc2626' }}>
              {mensaje.texto}
            </div>
          )}

          <form className="acceso-form" onSubmit={handleSubmit}>
            <div className="acceso-form-group">
              <label htmlFor="nombre">Cambiar Nombre</label>
              <input
                type="text"
                id="nombre"
                name="nombre"
                value={formData.nombre}
                onChange={handleChange}
                required
              />
            </div>

            <div className="acceso-form-group">
              <label htmlFor="password">Nueva Contraseña (Opcional)</label>
              <input
                type="password"
                id="password"
                name="password"
                value={formData.password}
                onChange={handleChange}
              />
            </div>

            <div className="acceso-form-group">
              <label htmlFor="confirm_password">Confirmar Nueva Contraseña</label>
              <input
                type="password"
                id="confirm_password"
                name="confirm_password"
                value={formData.confirm_password}
                onChange={handleChange}
              />
            </div>

            <button type="submit" className="acceso-btn">
              Guardar Cambios
            </button>
          </form>
        </div>
      </main>
    </div>
  );
}





