import { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import './acceso.css';
import '../welcome/fondo/fondo.css';
import '../welcome/fondo/barra.css';
import SpaceGL from '../welcome/fondo/SpaceGL';
import { API_URL } from '../../shared/config';

export default function Acceso() {
  const navigate = useNavigate();
  const { setRole } = useAuth();
  
  const [formData, setFormData] = useState({ correo: '', password: '' });
  const [error, setError] = useState(null);
  const [cargando, setCargando] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  const handleChange = (e) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError(null);
    setCargando(true);

    try {
      const response = await fetch(`${API_URL}/usuarios/acceso/`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(formData)
      });

      const data = await response.json();

      if (response.ok) {
        if (data.user && data.user.role) {
          setRole(data.user.role);
          localStorage.setItem('vectorisk_role', data.user.role);
          localStorage.setItem('vectorisk_user', JSON.stringify(data.user));
        }
        if (data.token) {
          localStorage.setItem('vectorisk_token', data.token);
        }
        navigate('/dashboard');
      } else {
        const errorMsg = data.error || 'Credenciales inválidas.';
        if (!errorMsg.includes('ya está registrado')) {
          setError(errorMsg);
        }
      }
    } catch (err) {
      setError('Error al conectar con el servidor.');
    } finally {
      setCargando(false);
    }
  };

  return (
    <div className="acceso-page">
      <header className="welcome-bar">
        <SpaceGL seed={0.37} />
        <button 
          className="welcome-access-btn" 
          onClick={() => navigate('/')}
          title="VOLVER"
        >
          <span className="welcome-access-text">VOLVER</span>
        </button>
      </header>

      <main className="acceso-main-content">
        
        <div className="acceso-card-image-wrapper">
          <SpaceGL seed={0.82} />
        </div>

        <div className="acceso-card-form">
          <h1 className="acceso-title" style={{ textTransform: 'uppercase' }}>Acceso</h1>
          
          

          <form className="acceso-form" onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '12px', justifyContent: 'center', flex: 1 }}>
            
            {/* BLOQUE ARRIBA: Ajustado a 81px */}
            <div style={{ height: '81px', flexShrink: 0, pointerEvents: 'none' }} aria-hidden="true"></div>

            {/* CORREO: Separación reducida a 4px hacia la contraseña */}
            <div className="acceso-form-group" style={{ display: 'flex', flexDirection: 'column', gap: '12px', margin: 0, marginBottom: '4px' }}>
              <label htmlFor="correo" style={{ textTransform: 'uppercase', fontSize: '14px', fontWeight: 600, color: 'var(--titulo-sobre-blanco)', margin: 0, lineHeight: 'normal' }}>
                Correo Electrónico
              </label>
              <input 
                type="email" 
                id="correo" 
                name="correo" 
                required 
                value={formData.correo} 
                onChange={handleChange} 
                style={{ height: '12mm', padding: '0 12px', border: '2px solid var(--espacio-oscuro)', borderRadius: '0px', fontSize: '14px', fontWeight: 600, color: 'var(--texto-escrito)', boxSizing: 'border-box', margin: 0 }}
              />
            </div>

            {/* CONTRASEÑA: Intacta, anclada en su sitio */}
            <div className="acceso-form-group" style={{ display: 'flex', flexDirection: 'column', gap: '12px', margin: 0 }}>
              <label htmlFor="password" style={{ textTransform: 'uppercase', fontSize: '14px', fontWeight: 600, color: 'var(--titulo-sobre-blanco)', margin: 0, lineHeight: 'normal' }}>
                Contraseña
              </label>
              <div className="password-wrapper" style={{ position: 'relative', display: 'flex', width: '100%' }}>
                <input 
                  type={showPassword ? "text" : "password"} 
                  id="password" 
                  name="password" 
                  required 
                  value={formData.password} 
                  onChange={handleChange} 
                  style={{ width: '100%', height: '12mm', padding: '0 44px 0 12px', border: '2px solid var(--espacio-oscuro)', borderRadius: '0px', fontSize: '14px', fontWeight: 600, color: 'var(--texto-escrito)', boxSizing: 'border-box', margin: 0 }}
                />
                <button 
                  type="button" 
                  className="password-toggle-btn" 
                  onClick={() => setShowPassword(!showPassword)}
                  title={showPassword ? "Ocultar contraseña" : "Mostrar contraseña"}
                >
                  {showPassword ? (
                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="square" strokeLinejoin="miter">
                      <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"></path>
                      <circle cx="12" cy="12" r="3"></circle>
                    </svg>
                  ) : (
                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="square" strokeLinejoin="miter">
                      <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"></path>
                      <line x1="1" y1="1" x2="23" y2="23"></line>
                    </svg>
                  )}
                </button>
              </div>
            </div>

            {/* BOTÓN: Separación reducida a 4px hacia abajo */}
            <button type="submit" className="acceso-btn" disabled={cargando}>
              <SpaceGL seed={0.37} />
              <span className="btn-texto">{cargando ? 'Verificando...' : 'ACCEDER'}</span>
            </button>

            {/* BLOQUE ABAJO: Ajustado a 81px */}
            <div style={{ height: '81px', flexShrink: 0, pointerEvents: 'none' }} aria-hidden="true"></div>

          </form>

          <div className="acceso-links" style={{ margin: 0, textAlign: 'center', fontSize: '14px', color: 'var(--espacio-oscuro)' }}>
            ¿No tienes una cuenta? <Link to="/registro" className="acceso-gold-link">Regístrate aquí</Link>
          </div>
        </div>

      </main>
    </div>
  );
}
