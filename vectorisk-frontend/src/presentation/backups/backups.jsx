import { useNavigate, useLocation } from 'react-router-dom';
import { useState, useEffect, useMemo } from 'react';

import SharedDashboardBar from '../../shared/SharedDashboardBar';
import TopBarLeft from '../../shared/TopBarLeft';
import TopBarActions from '../../shared/TopBarActions';
import Spinner from '../../shared/Spinner';
import '../dashboard/Dashboard.css';
import './backups.css';

import { API_URL as API_BASE_URL, cabeceraAuth } from '../../shared/config';

export default function Backups() {
  const navigate = useNavigate();
  const [backups, setBackups] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [generando, setGenerando] = useState(false);
  const [descargando, setDescargando] = useState(false);
  const [mensaje, setMensaje] = useState(null);
  const [error, setError] = useState(null);
  
  const [vistaActual, setVistaActual] = useState('tabla');

  // Paginación
  const [paginaActual, setPaginaActual] = useState(1);
  const registrosPorPagina = 12; 

  useEffect(() => {
    cargarBackups();
  }, []);

  const cargarBackups = async () => {
    try {
      setCargando(true);
      setError(null);
      const res = await fetch(`${API_BASE_URL}/backups/`, { headers: cabeceraAuth() });
      const text = await res.text();
      let data;
      try {
        data = JSON.parse(text);
      } catch (e) {
        throw new Error("Respuesta del servidor no válida (posible error de ruta).");
      }
      
      if (!res.ok) throw new Error(data.error || data.detail || `Error ${res.status} al obtener respaldos`);
      setBackups(data.backups || []);
      setPaginaActual(1);
    } catch (err) {
      setError(err.message);
    } finally {
      setCargando(false);
    }
  };

  const handleCrearRespaldo = async () => {
    try {
      setGenerando(true);
      setError(null);
      setMensaje(null);
      const res = await fetch(`${API_BASE_URL}/backups/`, { 
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...cabeceraAuth() },
      });
      const text = await res.text();
      let data;
      try {
        data = JSON.parse(text);
      } catch (e) {
        throw new Error("Respuesta del servidor no válida.");
      }
      
      if (!res.ok || !data.success) throw new Error(data.error || data.detail || 'No se pudo generar la copia.');
      setMensaje(`Respaldo generado exitosamente.`);
      await cargarBackups();
    } catch (err) {
      setError(err.message);
    } finally {
      setGenerando(false);
    }
  };

  const handleDescargarUltimo = async () => {
    if (backups.length === 0) {
      setError("No hay backups para descargar.");
      return;
    }
    const ultimo = backups[0];
    try {
      setDescargando(true);
      setError(null);
      const res = await fetch(`${API_BASE_URL}/backups/${ultimo.id}/descargar/`, { headers: cabeceraAuth() });
      if (!res.ok) throw new Error('Error al descargar el archivo del servidor.');
      const blob = await res.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = ultimo.nombre_archivo;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
    } catch (err) {
      setError(err.message);
    } finally {
      setDescargando(false);
    }
  };

  const bytesTotales = backups.reduce((acc, b) => acc + (b.tamano_bytes || 0), 0);
  const espacioTotalFormateado = useMemo(() => {
    if (bytesTotales < 1024) return `${bytesTotales} B`;
    if (bytesTotales < 1024 * 1024) return `${(bytesTotales / 1024).toFixed(1)} KB`;
    return `${(bytesTotales / (1024 * 1024)).toFixed(2)} MB`;
  }, [bytesTotales]);

  const conteoTipos = useMemo(() => {
    let auto = 0;
    let manual = 0;
    backups.forEach((b) => {
      if (b.tipo === 'AUTOMATICO') auto++;
      else manual++;
    });
    return { auto, manual };
  }, [backups]);

  const porcentajeAuto = backups.length > 0 ? Math.round((conteoTipos.auto / backups.length) * 100) : 0;
  const maxBackups = 20;
  const usoCapacidad = Math.round((backups.length / maxBackups) * 100);

  const totalPaginas = Math.ceil(backups.length / registrosPorPagina) || 1;
  const indiceUltimo = paginaActual * registrosPorPagina;
  const indicePrimero = indiceUltimo - registrosPorPagina;
  const backupsActuales = backups.slice(indicePrimero, indiceUltimo);

  const puedeInteraccionar = totalPaginas > 1;

  const irPaginaAnterior = () => {
    if (puedeInteraccionar) {
      setPaginaActual(prev => (prev > 1 ? prev - 1 : totalPaginas));
    }
  };
  
  const irPaginaSiguiente = () => {
    if (puedeInteraccionar) {
      setPaginaActual(prev => (prev < totalPaginas ? prev + 1 : 1));
    }
  };

  return (
    <div className="dashboard-page explorar-vectores-root" style={{ backgroundColor: 'var(--endeavour-50)' }}>
      <header className="dashboard-bar">
        <TopBarLeft />
        <nav className="dashboard-bar-nav">
          <button type="button" className="dashboard-bar-link is-active" style={{ cursor: "default" }}>
            Backups
          </button>
        </nav>
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          <TopBarActions />
        </div>
      </header>

      <main className="dashboard-content explorar-vectores-view" style={{ padding: '0', overflow: 'hidden' }}>
        <div className="dashboard-frame" style={{ width: '100%', height: '100%', position: 'relative', overflow: 'hidden', padding: '16px 76px 16px 16px' }}>
          
          <div className="top-right-stack" style={{ top: '16px', right: '16px', border: '2px solid var(--endeavour-400)', borderRadius: '8px', background: '#fff', overflow: 'hidden' }}>
            
            {vistaActual === 'tabla' && (
              <>
                <button 
                  className="rect-btn rect-btn-nav" 
                  title="Página Anterior"
                  onClick={irPaginaAnterior}
                  disabled={!puedeInteraccionar}
                  style={{ opacity: puedeInteraccionar ? 1 : 0.3, cursor: puedeInteraccionar ? 'pointer' : 'default' }}
                >
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <polyline points="18 15 12 9 6 15" />
                  </svg>
                </button>

                <button 
                  className="rect-btn rect-btn-nav" 
                  title="Página Siguiente"
                  onClick={irPaginaSiguiente}
                  disabled={!puedeInteraccionar}
                  style={{ opacity: puedeInteraccionar ? 1 : 0.3, cursor: puedeInteraccionar ? 'pointer' : 'default' }}
                >
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <polyline points="6 9 12 15 18 9" />
                  </svg>
                </button>
              </>
            )}

            <button 
              className="rect-btn rect-btn-nav" 
              title={vistaActual === 'tabla' ? 'Ver Gráficas' : 'Ver Tabla de Backups'}
              onClick={() => setVistaActual(vistaActual === 'tabla' ? 'graficas' : 'tabla')}
              style={{ background: vistaActual === 'graficas' ? 'var(--endeavour-100)' : '#fff', borderBottom: vistaActual === 'graficas' ? 'none' : '' }}
            >
              {vistaActual === 'tabla' ? (
                // ICONO GRÁFICAS (Análisis estilo mapa de Bolivia - ZIG ZAG)
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <polyline points="3 17 9 11 15 15 21 7"></polyline>
                </svg>
              ) : (
                // ICONO TABLA (Lista elegante)
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <line x1="8" y1="6" x2="21" y2="6"></line>
                  <line x1="8" y1="12" x2="21" y2="12"></line>
                  <line x1="8" y1="18" x2="21" y2="18"></line>
                  <line x1="3" y1="6" x2="3.01" y2="6"></line>
                  <line x1="3" y1="12" x2="3.01" y2="12"></line>
                  <line x1="3" y1="18" x2="3.01" y2="18"></line>
                </svg>
              )}
            </button>
            
            {vistaActual === 'tabla' && (
              <>
                <button 
                  className="rect-btn rect-btn-add" 
                  title="Crear Respaldo Ahora"
                  onClick={handleCrearRespaldo}
                  disabled={generando}
                >
                  {generando ? (
                    <div style={{ width: '14px', height: '14px', border: '2px solid var(--endeavour-300)', borderTopColor: '#16a34a', borderRadius: '50%', animation: 'spin 1s linear infinite' }} />
                  ) : (
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <line x1="12" y1="5" x2="12" y2="19" />
                      <line x1="5" y1="12" x2="19" y2="12" />
                    </svg>
                  )}
                </button>

                <button 
                  className="rect-btn rect-btn-nav" 
                  title="Actualizar Lista"
                  onClick={cargarBackups}
                  disabled={cargando}
                >
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <polyline points="23 4 23 10 17 10" />
                    <polyline points="1 20 1 14 7 14" />
                    <path d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15" />
                  </svg>
                </button>

                <button 
                  className="rect-btn rect-btn-nav" 
                  title="Descargar Último Backup"
                  onClick={handleDescargarUltimo}
                  disabled={descargando || backups.length === 0}
                  style={{ opacity: backups.length === 0 ? 0.3 : 1 }}
                >
                  {descargando ? (
                    <div style={{ width: '14px', height: '14px', border: '2px solid var(--endeavour-300)', borderTopColor: 'var(--endeavour-600)', borderRadius: '50%', animation: 'spin 1s linear infinite' }} />
                  ) : (
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                      <polyline points="7 10 12 15 17 10" />
                      <line x1="12" y1="15" x2="12" y2="3" />
                    </svg>
                  )}
                </button>
              </>
            )}

          </div>

          <div className="explorar-frame-container" style={{ height: '100%', overflow: 'hidden', display: 'flex', flexDirection: 'column' }}>

            {mensaje && (
              <div style={{ padding: '12px 16px', marginBottom: '16px', background: '#ecfdf5', color: '#065f46', border: '1px solid #6ee7b7', borderRadius: '4px', fontSize: '14px', flexShrink: 0 }}>
                {mensaje}
              </div>
            )}
            {error && (
              <div style={{ padding: '12px 16px', marginBottom: '16px', background: '#fef2f2', color: '#991b1b', border: '1px solid #fca5a5', borderRadius: '4px', fontSize: '14px', flexShrink: 0 }}>
                {error}
              </div>
            )}

            {vistaActual === 'tabla' ? (
              <article className="view-metamorfosis-card" style={{ display: 'flex', flexDirection: 'column' }}>
                <div className="card-header-row" style={{ marginBottom: '16px', borderBottom: '2px solid var(--endeavour-100)', paddingBottom: '12px' }}>
                  <span className="spec-card-label text-left">ARCHIVOS DE RESPALDO:</span>
                  {totalPaginas > 1 && (
                    <span className="metamorfosis-tipo-display" style={{ fontSize: '12px', fontWeight: 'bold', color: 'var(--endeavour-600)' }}>
                      PÁGINA {paginaActual} DE {totalPaginas}
                    </span>
                  )}
                </div>

                <div className="metamorfosis-clean-list" style={{ flex: 1, overflowY: 'auto', position: 'relative' }}>
                  {cargando && backups.length === 0 ? (
                    <Spinner capa claro />
                  ) : backups.length === 0 ? (
                    <div className="metamorfosis-empty-msg">NO HAY DATOS DE RESPALDO REGISTRADOS</div>
                  ) : (
                    backupsActuales.map((b) => {
                      const nombreLimpio = `backup_vectorisk_${b.tipo.toLowerCase()}.json`;
                      
                      return (
                        <div key={b.id} className="metamorfosis-clean-item" style={{ borderBottom: '1px solid var(--endeavour-100)', padding: '16px 0', width: '100%', display: 'grid', gridTemplateColumns: '1.5fr 1fr 1.5fr', alignItems: 'center' }}>
                          
                          {/* 1. SECCIÓN IZQUIERDA: Punto original y Nombre */}
                          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                            <span className="clean-etapa-text" style={{ margin: 0, padding: 0, color: 'var(--endeavour-950)' }}>
                              <span className="etapa-dot">•</span> {nombreLimpio}
                            </span>
                          </div>

                          {/* 2. SECCIÓN CENTRAL: Automático / Manual al centro */}
                          <div style={{ textAlign: 'center', fontWeight: 'bold', fontSize: '14px', color: b.tipo === 'AUTOMATICO' ? 'var(--endeavour-600)' : '#d97706' }}>
                            {b.tipo}
                          </div>

                          {/* 3. SECCIÓN DERECHA: Fecha y Peso separados */}
                          <div className="clean-dias-text" style={{ display: 'flex', justifyContent: 'flex-end', gap: '32px', margin: 0, color: 'var(--endeavour-700)' }}>
                            <span>{b.fecha}</span>
                            <span style={{ width: '70px', textAlign: 'right', color: 'var(--endeavour-950)' }}>{b.tamano_formateado}</span>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </article>
            ) : (
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: '24px', flex: 1, alignContent: 'start', overflowY: 'auto', paddingBottom: '16px' }}>
                
                <article className="view-metamorfosis-card" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '24px', padding: '24px' }}>
                  <h3 style={{ fontSize: '16px', fontWeight: 'bold', color: 'var(--endeavour-950)', margin: 0, alignSelf: 'flex-start' }}>DISTRIBUCIÓN POR TIPO</h3>
                  {backups.length > 0 ? (
                    <div style={{ display: 'flex', alignItems: 'center', gap: '32px', width: '100%', justifyContent: 'center' }}>
                      <div style={{ position: 'relative', width: '140px', height: '140px', borderRadius: '50%', background: `conic-gradient(var(--endeavour-600) ${porcentajeAuto}%, #fef3c7 0)` }}>
                        <div style={{ position: 'absolute', top: '25px', left: '25px', right: '25px', bottom: '25px', background: '#fff', borderRadius: '50%' }}></div>
                      </div>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', fontSize: '14px' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                          <span style={{ width: '16px', height: '16px', background: 'var(--endeavour-600)', borderRadius: '4px' }}></span>
                          <span style={{ color: 'var(--endeavour-900)' }}>Automático <strong>{conteoTipos.auto}</strong></span>
                        </div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                          <span style={{ width: '16px', height: '16px', background: '#fef3c7', borderRadius: '4px' }}></span>
                          <span style={{ color: 'var(--endeavour-900)' }}>Manual <strong>{conteoTipos.manual}</strong></span>
                        </div>
                      </div>
                    </div>
                  ) : (
                    <p style={{ fontSize: '14px', color: 'var(--endeavour-400)', marginTop: '24px' }}>Sin datos disponibles</p>
                  )}
                </article>

                <article className="view-metamorfosis-card" style={{ display: 'flex', flexDirection: 'column', gap: '16px', padding: '24px' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
                    <h3 style={{ fontSize: '16px', fontWeight: 'bold', color: 'var(--endeavour-950)', margin: 0 }}>CAPACIDAD RETENCIÓN</h3>
                    <span style={{ fontSize: '16px', fontWeight: 'bold', color: usoCapacidad > 80 ? '#dc2626' : 'var(--endeavour-700)' }}>{backups.length} / {maxBackups}</span>
                  </div>
                  <div style={{ height: '24px', background: 'var(--endeavour-100)', borderRadius: '12px', overflow: 'hidden', marginTop: '16px' }}>
                    <div style={{ height: '100%', width: `${usoCapacidad}%`, background: usoCapacidad > 80 ? '#ef4444' : 'var(--endeavour-500)', transition: 'width 0.5s ease' }}></div>
                  </div>
                  <p style={{ fontSize: '13px', color: 'var(--endeavour-600)', margin: '8px 0 0 0' }}>
                    Política de rotación FIFO establecida a los {maxBackups} respaldos.
                  </p>
                </article>

                <article className="view-metamorfosis-card" style={{ display: 'flex', flexDirection: 'column', gap: '16px', justifyContent: 'center', padding: '24px' }}>
                  <h3 style={{ fontSize: '16px', fontWeight: 'bold', color: 'var(--endeavour-950)', margin: 0 }}>ESPACIO EN DISCO</h3>
                  <div style={{ fontSize: '42px', fontWeight: 'bold', color: 'var(--endeavour-600)' }}>
                    {espacioTotalFormateado}
                  </div>
                  <p style={{ fontSize: '13px', color: 'var(--endeavour-600)', margin: 0 }}>
                    Suma total del tamaño de los archivos de copia de seguridad.
                  </p>
                </article>

              </div>
            )}

          </div>
        </div>
      </main>
    </div>
  );
}






