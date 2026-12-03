import { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import './registro.css';
import '../welcome/fondo/fondo.css';
import '../welcome/fondo/barra.css';
import SpaceGL from '../welcome/fondo/SpaceGL';
import { API_URL } from '../../shared/config';

export default function Registro() {
  const navigate = useNavigate();
  const { setRole } = useAuth();
  
  const [formData, setFormData] = useState({
    nombre: '',
    correo: '',
    password: '',
    confirm_password: ''
  });
  const [error, setError] = useState(null);
  const [cargando, setCargando] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const handleChange = (e) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError(null);

    if (formData.password !== formData.confirm_password) {
      setError('Las contraseñas no coinciden.');
      return;
    }

    setCargando(true);

    try {
      const response = await fetch(`${API_URL}/usuarios/registro/`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(formData)
      });

      const data = await response.json();

      if (response.ok) {
        setRole(data.role || 'USER');
        navigate('/dashboard');
      } else {
        const errorMsg = data.error || 'Error al registrar.';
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
    <div className="registro-page">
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

      <main className="registro-main-content">
        
        <div className="registro-card-image-wrapper">
          <SpaceGL seed={0.82} />
        </div>

        <div className="registro-card-form">
          <h1 className="registro-title">Registro</h1>
          
          

          <form className="registro-form" onSubmit={handleSubmit}>
            <div className="registro-form-group">
              <label htmlFor="nombre">Nombre</label>
              <input 
                type="text" 
                id="nombre" 
                name="nombre" 
                required 
                value={formData.nombre} 
                onChange={handleChange} 
              />
            </div>

            <div className="registro-form-group">
              <label htmlFor="correo">Correo Electrónico</label>
              <input 
                type="email" 
                id="correo" 
                name="correo" 
                required 
                value={formData.correo} 
                onChange={handleChange} 
              />
            </div>

            <div className="registro-form-group">
              <label htmlFor="password">Contraseña</label>
              <div className="password-wrapper">
                <input 
                  type={showPassword ? "text" : "password"} 
                  id="password" 
                  name="password" 
                  required 
                  value={formData.password} 
                  onChange={handleChange} 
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

            <div className="registro-form-group">
              <label htmlFor="confirm_password">Confirmar Contraseña</label>
              <div className="password-wrapper">
                <input 
                  type={showConfirmPassword ? "text" : "password"} 
                  id="confirm_password" 
                  name="confirm_password" 
                  required 
                  value={formData.confirm_password} 
                  onChange={handleChange} 
                />
                <button 
                  type="button" 
                  className="password-toggle-btn" 
                  onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                  title={showConfirmPassword ? "Ocultar contraseña" : "Mostrar contraseña"}
                >
                  {showConfirmPassword ? (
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

            <button type="submit" className="registro-btn" disabled={cargando}>
              <SpaceGL seed={0.37} />
              <span className="btn-texto">{cargando ? 'REGISTRANDO...' : 'REGISTRAR'}</span>
            </button>
          </form>

          <div className="registro-links">
            ¿Ya tienes una cuenta? <Link to="/acceso" className="registro-gold-link">Accede aquí</Link>
          </div>
        </div>
      </main>
    </div>
  );
}
