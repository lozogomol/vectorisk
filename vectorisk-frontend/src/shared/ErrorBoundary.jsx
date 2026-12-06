import { Component } from 'react';
import { useLocation } from 'react-router-dom';
import './ErrorBoundary.css';

/**
 * Si una página falla al dibujarse, en vez de la pantalla en blanco muestra un mensaje con el
 * estilo del sistema y registra el error en la consola. Se reinicia al cambiar de página
 * (resetKey) o con el botón VOLVER A INTENTAR.
 */
class LimiteDeErrores extends Component {
  constructor(props) {
    super(props);
    this.state = { error: null };
  }

  static getDerivedStateFromError(error) {
    return { error };
  }

  componentDidCatch(error, info) {
    console.error('[VectoRisk] Error en la página:', error, info?.componentStack || '');
  }

  componentDidUpdate(previas) {
    if (previas.resetKey !== this.props.resetKey && this.state.error) this.setState({ error: null });
  }

  render() {
    if (!this.state.error) return this.props.children;
    return (
      <div className="error-pagina" role="alert">
        <div className="error-pagina-tarjeta">
          <div className="error-pagina-encabezado">ALGO SALIÓ MAL</div>
          <div className="error-pagina-cuerpo">
            <p>Esta página tuvo un problema y no se pudo mostrar.</p>
            <p className="error-pagina-detalle">{String(this.state.error?.message || this.state.error)}</p>
            <div className="error-pagina-botones">
              <button type="button" onClick={() => this.setState({ error: null })}>VOLVER A INTENTAR</button>
              <button type="button" onClick={() => { window.location.href = '/dashboard'; }}>IR AL INICIO</button>
            </div>
          </div>
        </div>
      </div>
    );
  }
}

/** ErrorBoundary que se reinicia solo al cambiar de ruta (va dentro del BrowserRouter) */
export default function ErrorBoundary({ children }) {
  const { pathname } = useLocation();
  return <LimiteDeErrores resetKey={pathname}>{children}</LimiteDeErrores>;
}
