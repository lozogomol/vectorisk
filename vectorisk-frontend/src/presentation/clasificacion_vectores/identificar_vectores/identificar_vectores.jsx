import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';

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
const DONAS = 3; // especies más probables en PROBABILIDADES

// Tarjeta chica de arriba (como ORDEN / FAMILIA / CANTIDAD en /explorar-vectores).
// Sin dato: el contenido blanco queda vacío
function TarjetaDato({ titulo, semilla, children }) {
  return (
    <div className="spec-editorial-card dossier-stat-card">
      <span><SpaceGL seed={semilla} />{titulo}</span>
      <div className="idv-valor">{children}</div>
    </div>
  );
}

// Tarjeta grande de abajo (como ENFERMEDADES / METAMORFOSIS en /explorar-vectores)
// `pie`: botón a lo ancho de la tarjeta, al final
function TarjetaGrande({ titulo, semilla, children, pie = null }) {
  return (
    <div className="spec-editorial-card enfermedades-card">
      <span><SpaceGL seed={semilla} />{titulo}</span>
      <div className="idv-lista">{children}</div>
      {pie}
    </div>
  );
}

// Gráfica circular (anillo) en SVG: porcentaje grande al centro y nombre común debajo.
// pathLength=100 hace que el trazo lleno sea directamente el porcentaje
function Dona({ probabilidad, nombre, titulo, primera, retraso }) {
  const lleno = Math.max(0, Math.min(1, probabilidad)) * 100;
  return (
    <figure className={`idv-dona idv-aparece${primera ? ' is-primera' : ''}`} style={{ '--retraso': `${retraso}ms` }} title={titulo}>
      <div className="idv-dona-anillo">
        <svg viewBox="0 0 100 100" aria-hidden="true">
          <circle className="idv-dona-pista" cx="50" cy="50" r="42" pathLength="100" />
          <circle className="idv-dona-lleno" cx="50" cy="50" r="42" pathLength="100" style={{ strokeDashoffset: 100 - lleno }} />
        </svg>
        <strong>{porcentaje(probabilidad)}</strong>
      </div>
      <figcaption>{nombre}</figcaption>
    </figure>
  );
}

export default function IdentificarVectores() {
  const navigate = useNavigate();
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
                        <div className="idv-donas">
                          {/* Podio 2 · 1 · 3: la más probable al centro */}
                          {[1, 0, 2].map((puesto) => resultado.ranking.slice(0, DONAS)[puesto]).filter(Boolean).map((e) => {
                            const puesto = resultado.ranking.indexOf(e);
                            const d = datos(e);
                            return (
                              <Dona
                                key={e.clase}
                                probabilidad={e.probabilidad}
                                nombre={d.comun}
                                titulo={`${d.comun} (${d.cientifico})`}
                                primera={puesto === 0}
                                retraso={puesto * 120}
                              />
                            );
                          })}
                        </div>
                      )}
                    </TarjetaGrande>

                    <TarjetaGrande
                      titulo="ENFERMEDADES"
                      semilla={0.37}
                      pie={vector && (
                        <button
                          type="button"
                          className="idv-boton-ficha idv-aparece"
                          disabled={!vector.vectorBD}
                          onClick={() => navigate(`/explorar-vectores?vector=${encodeURIComponent(vector.vectorBD.id)}`)}
                        >
                          <SpaceGL seed={0.52} />
                          {vector.vectorBD ? 'VER FICHA' : 'FICHA NO DISPONIBLE'}
                        </button>
                      )}
                    >
                      {vector && (
                        <>
                          {vector.enfermedades.length > 0 ? (
                            /* Igual que la tarjeta ENFERMEDADES de /explorar-vectores: enfermedad a la izquierda, tipo a la derecha */
                            <div className="idv-enfermedades idv-aparece">
                              {vector.enfermedades.map((item, i) => (
                                <div key={i} className="idv-enfermedad">
                                  <span>{item.enfermedad}</span>
                                  <span>{item.tipo}</span>
                                </div>
                              ))}
                            </div>
                          ) : (
                            <div className="idv-vacio idv-aparece">NINGUNA ENFERMEDAD REGISTRADA</div>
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
