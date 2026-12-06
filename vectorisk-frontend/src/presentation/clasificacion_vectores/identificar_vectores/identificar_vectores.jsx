import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';

import SharedDashboardBar from '../../../shared/SharedDashboardBar';
import SpaceGL from '../../welcome/fondo/SpaceGL';
import Spinner from '../../../shared/Spinner';
import IconoImagen from '../../../shared/IconoImagen';
import { obtenerVectores } from '../explorar_vectores/explorarVectoresService';
import { identificar, cargarModelo, buscarEnCatalogo } from './identificador';
import { datosDelVector } from '../../../shared/catalogoVectores';
import '../../dashboard/Dashboard.css';
// Misma estructura y estilo que /explorar-vectores: se reutilizan sus clases y su CSS
import '../explorar_vectores/explorar_vectores.css';
import './identificar_vectores.css';

const porcentaje = (p) => `${Math.round(p * 100)} %`;
const ancho = (p) => `${Math.max(0, Math.min(1, p)) * 100}%`;
const FILAS_GRAFICA = 5;

// Tarjeta chica de arriba (como ORDEN / FAMILIA / CANTIDAD en /explorar-vectores).
// Sin dato: línea punteada, igual que los campos del ABM en modo CREAR
function TarjetaDato({ titulo, semilla, children }) {
  return (
    <div className="spec-editorial-card dossier-stat-card">
      <span><SpaceGL seed={semilla} />{titulo}</span>
      <div className="idv-valor">{children ?? <span className="idv-punteado idv-punteado-dato" aria-hidden="true" />}</div>
    </div>
  );
}

// Tarjeta grande de abajo (como ENFERMEDADES / METAMORFOSIS en /explorar-vectores)
function TarjetaGrande({ titulo, semilla, children }) {
  return (
    <div className="spec-editorial-card enfermedades-card">
      <span><SpaceGL seed={semilla} />{titulo}</span>
      <div className="idv-lista">{children}</div>
    </div>
  );
}

export default function IdentificarVectores() {
  const inputArchivo = useRef(null);
  const inputCamara = useRef(null);
  const turno = useRef(0); // descarta resultados de imágenes anteriores

  const [imagenUrl, setImagenUrl] = useState(null);
  const [imagenCargada, setImagenCargada] = useState(null);
  const [analizando, setAnalizando] = useState(false);
  const [resultado, setResultado] = useState(null);
  const [error, setError] = useState('');
  const [arrastrando, setArrastrando] = useState(false);
  const [vectores, setVectores] = useState([]);

  // Catálogo de /explorar-vectores (para la ficha) y modelo: se cargan al entrar
  useEffect(() => {
    obtenerVectores().then(setVectores).catch(() => setVectores([]));
    cargarModelo().catch(() => { /* se reintenta al analizar */ });
  }, []);

  // Libera la URL de la vista previa anterior
  useEffect(() => () => { if (imagenUrl) URL.revokeObjectURL(imagenUrl); }, [imagenUrl]);

  const analizar = async (archivo) => {
    if (!archivo) return;
    if (!archivo.type.startsWith('image/')) {
      setError('El archivo no es una imagen');
      return;
    }
    const miTurno = ++turno.current;
    setImagenUrl(URL.createObjectURL(archivo));
    setResultado(null);
    setError('');
    setAnalizando(true);
    try {
      const r = await identificar(archivo);
      if (miTurno === turno.current) setResultado(r);
    } catch (e) {
      console.error('Error al identificar el vector:', e);
      if (miTurno === turno.current) setError('No se pudo analizar la imagen');
    } finally {
      if (miTurno === turno.current) setAnalizando(false);
    }
  };

  const alElegir = (e) => {
    analizar(e.target.files?.[0]);
    e.target.value = ''; // permite volver a elegir la misma foto
  };

  const limpiar = () => {
    turno.current++;
    setImagenUrl(null);
    setImagenCargada(null);
    setResultado(null);
    setError('');
    setAnalizando(false);
  };

  const soltar = (e) => {
    e.preventDefault();
    setArrastrando(false);
    analizar(e.dataTransfer.files?.[0]);
  };

  const abrirSelector = () => inputArchivo.current?.click();

  // Nombres, taxonomía y enfermedades: de la base de datos si el vector existe; si no, del catálogo
  const datos = (especie) => datosDelVector(especie.clase, buscarEnCatalogo(especie, vectores));
  const primera = resultado?.ranking[0];
  const seguro = Boolean(primera && resultado.seguro);
  const vector = seguro ? datos(primera) : null;

  return (
    <div className="dashboard-page explorar-vectores-root identificar-vectores-root">
      <SharedDashboardBar />

      <main className="dashboard-content">
        <div className="dashboard-frame" style={{ padding: 0, position: 'relative', overflow: 'hidden' }}>
          <div className="explorar-frame-container">
            <div className="editorial-body-content">
              <div className="magazine-spread fade-in">

                {/* IZQUIERDA: MARCO DE LA IMAGEN (acepta arrastrar y soltar) */}
                <div
                  className={`specimen-stage-frame idv-escenario${arrastrando ? ' is-arrastrando' : ''}${imagenUrl ? '' : ' is-vacio'}`}
                  onDragOver={(e) => { e.preventDefault(); setArrastrando(true); }}
                  onDragLeave={() => setArrastrando(false)}
                  onDrop={soltar}
                  onClick={() => !imagenUrl && abrirSelector()}
                  role={imagenUrl ? undefined : 'button'}
                  tabIndex={imagenUrl ? undefined : 0}
                  aria-label={imagenUrl ? undefined : 'Subir imagen (también puedes arrastrarla aquí)'}
                  onKeyDown={(e) => { if (!imagenUrl && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); abrirSelector(); } }}
                >
                  <SpaceGL seed={0.82} />
                  <div className="specimen-image-container">
                    {imagenUrl ? (
                      <img
                        key={imagenUrl}
                        src={imagenUrl}
                        alt="Imagen a identificar"
                        className={`specimen-hero-image${imagenCargada === imagenUrl ? ' is-cargada' : ''}`}
                        onLoad={() => setImagenCargada(imagenUrl)}
                      />
                    ) : (
                      <IconoImagen />
                    )}
                    {(analizando || (imagenUrl && imagenCargada !== imagenUrl)) && <Spinner capa />}
                  </div>
                </div>

                {/* DERECHA: COLUMNA DE BOTONES CUADRADOS (como ▲ ▼ PDF) */}
                <div className="top-right-stack">
                  <SpaceGL seed={0.67} />
                  <button className="rect-btn" type="button" onClick={abrirSelector} aria-label="Subir imagen" title="Subir imagen">
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                      <polyline points="17 8 12 3 7 8" />
                      <line x1="12" y1="3" x2="12" y2="15" />
                    </svg>
                  </button>
                  <button className="rect-btn" type="button" onClick={() => inputCamara.current?.click()} aria-label="Tomar foto" title="Tomar foto">
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z" />
                      <circle cx="12" cy="13" r="4" />
                    </svg>
                  </button>
                  <button className="rect-btn" type="button" onClick={limpiar} disabled={!imagenUrl} aria-label="Limpiar" title="Limpiar">
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <polyline points="3 6 5 6 21 6" />
                      <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
                    </svg>
                  </button>
                </div>

                <input ref={inputArchivo} type="file" accept="image/*" onChange={alElegir} hidden />
                <input ref={inputCamara} type="file" accept="image/*" capture="environment" onChange={alElegir} hidden />

                {/* CENTRO: TARJETAS, NOMBRE Y TARJETAS GRANDES (con resultado, los datos aparecen con fundido) */}
                <div className="editorial-dossier">

                  <div className="dossier-top-cards">
                    <TarjetaDato titulo="ORDEN" semilla={0.52}>
                      {vector?.orden ? <span className="idv-aparece">{vector.orden}</span> : null}
                    </TarjetaDato>
                    <TarjetaDato titulo="FAMILIA" semilla={0.67}>
                      {vector?.familia ? <span className="idv-aparece">{vector.familia}</span> : null}
                    </TarjetaDato>
                    <TarjetaDato titulo="CONFIANZA" semilla={0.82}>
                      {primera ? (
                        <div className="idv-confianza idv-aparece">
                          <strong>{porcentaje(primera.probabilidad)}</strong>
                          <div className="idv-barra"><div style={{ width: ancho(primera.probabilidad) }} /></div>
                        </div>
                      ) : null}
                    </TarjetaDato>
                  </div>

                  {/* Sin resultado el espacio queda vacío; con resultado aparece con un fundido */}
                  <div className="editorial-header-group idv-titulo">
                    {seguro ? (
                      <>
                        <h1 className="editorial-common-name idv-aparece">{vector.comun}</h1>
                        <h2 className="editorial-scientific-name idv-aparece">{vector.cientifico}</h2>
                      </>
                    ) : resultado || error ? (
                      <>
                        <h1 className="editorial-common-name is-dudoso idv-aparece">NO IDENTIFICADO</h1>
                        <h2 className="editorial-scientific-name idv-aparece">{error}</h2>
                      </>
                    ) : null}
                  </div>

                  {/* Sin resultado: solo el encabezado y el contenido blanco vacío */}
                  <div className="dossier-bottom-cards">
                    <TarjetaGrande titulo="PROBABILIDADES" semilla={0.41}>
                      {resultado && (
                        <div className="idv-grafica">
                          {resultado.ranking.slice(0, FILAS_GRAFICA).map((e, i) => {
                            const d = datos(e);
                            return (
                              <div key={e.clase} className={`idv-grafica-fila idv-aparece${i === 0 ? ' is-primera' : ''}`} style={{ '--retraso': `${i * 80}ms` }}>
                                <span className="idv-texto" title={`${d.comun} (${d.cientifico})`}>{d.comun}</span>
                                <div className="idv-grafica-pista"><div style={{ width: ancho(e.probabilidad) }} /></div>
                                <span className="idv-grafica-valor">{porcentaje(e.probabilidad)}</span>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </TarjetaGrande>

                    <TarjetaGrande titulo="ENFERMEDADES" semilla={0.37}>
                      {vector && (
                        <>
                          {vector.enfermedades.length > 0 ? (
                            <table className="idv-tabla idv-aparece">
                              <thead>
                                <tr><th>ENFERMEDAD</th><th>TIPO</th></tr>
                              </thead>
                              <tbody>
                                {vector.enfermedades.map((item, i) => (
                                  <tr key={i}><td>{item.enfermedad}</td><td>{item.tipo}</td></tr>
                                ))}
                              </tbody>
                            </table>
                          ) : (
                            <div className="idv-vacio idv-aparece">NINGUNA ENFERMEDAD REGISTRADA</div>
                          )}
                          {vector.vectorBD ? (
                            <Link className="idv-ficha idv-aparece" to={`/explorar-vectores?vector=${encodeURIComponent(vector.vectorBD.id)}`}>
                              VER FICHA COMPLETA →
                            </Link>
                          ) : (
                            <span className="idv-ficha is-deshabilitada idv-aparece">FICHA NO DISPONIBLE</span>
                          )}
                        </>
                      )}
                    </TarjetaGrande>
                  </div>

                </div>
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
