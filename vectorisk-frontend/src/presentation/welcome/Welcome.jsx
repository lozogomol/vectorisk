import { useNavigate } from 'react-router-dom';
import './Welcome.css';
import './fondo/fondo.css';
import './fondo/barra.css';
import SpaceGL from './fondo/SpaceGL';

export default function Welcome() {
  const navigate = useNavigate();

  return (
    <div className="welcome-container">
      <header className="welcome-bar">
        <SpaceGL seed={0.37} />
        <button 
          className="welcome-access-btn" 
          onClick={() => navigate('/acceso')}
          title="ACCEDER"
        >
          <span className="welcome-access-text">ACCEDER</span>
        </button>
      </header>
      
      <main className="welcome-large-card">
        <SpaceGL seed={0.82} />
      </main>
    </div>
  );
}

