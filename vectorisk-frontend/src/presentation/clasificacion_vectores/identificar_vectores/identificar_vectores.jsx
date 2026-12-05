import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';

import SharedDashboardBar from '../../../shared/SharedDashboardBar';
import SpaceGL from '../../welcome/fondo/SpaceGL';
import Spinner from '../../../shared/Spinner';
import IconoImagen from '../../../shared/IconoImagen';
import { obtenerVectores } from '../explorar_vectores/explorarVectoresService';
import { identificar, cargarModelo, buscarEnCatalogo } from './identificador';
import '../../dashboard/Dashboard.css';
// Misma estructura y estilo que /explorar-vectores: se reutilizan sus clases y su CSS
import '../explorar_vectores/explorar_vectores.css';
import './identificar_vectores.css';

const porcentaje = (p) => `${Math.round(p * 100)} %`;
const SIN_DATO = '—';
const ancho = (p) => `${Math.max(0, Math.min(1, p)) * 100}%`;

// Enfermedades del catálogo, igual que en /explorar-vectores: [{ enfermedad, tipo }]
const listaEnfermedades = (vector) => {
  if (!vector?.enfermedades) return [];
  const enf = vector.enfermedades.split(/[\n,;]+/).map((s) => s.trim()).filter(Boolean);
  const tipos = (vector.tipo_enfermedad || '').split(/[\n,;]+/).map((s) => s.trim()).filter(Boolean);
  return enf.map((e, i) => ({ enfermedad: e, tipo: tipos[i] || tipos[0] || 'VIRUS' }));
};

// Tarjeta chica de arriba (como ORDEN / FAMILIA / CANTIDAD en /explorar-vectores)
function TarjetaDato({ titulo, semilla, valor }) {
  return (
    <div className="spec-editorial-card dossier-stat-card">
      <span><SpaceGL seed={semilla} />{titulo}</span>
      <div className="idv-valor">{valor}</div>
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

  const primera = resultado?.ranking[0];
  const seguro = Boolean(primera && resultado.seguro);
  const vectorCatalogo = seguro ? buscarEnCatalogo(primera, vectores) : null;
  const enfermedades = listaEnfermedades(vectorCatalogo);

  // Título central según el estado
  let titulo = 'IDENTIFICAR VECTOR';
  let subtitulo = 'Sube o toma una foto';
  if (error) {
    titulo = 'ERROR';
    subtitulo = error;
  } else if (analizando) {
    subtitulo = 'Analizando…';
  } else if (seguro) {
    titulo = primera.comun;
    subtitulo = primera.cientifico;
  } else if (resultado) {
    titulo = 'NO IDENTIFICADO';
    subtitulo = 'No se pudo identificar con seguridad';
  }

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
                  aria-label={imagenUrl ? undefined : 'Subir imagen'}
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
                      <IconoImagen texto="ARRASTRA UNA IMAGEN AQUÍ" />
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

                {/* CENTRO: TARJETAS, NOMBRE Y TARJETAS GRANDES */}
                <div className="editorial-dossier">

                  <div className="dossier-top-cards">
                    <TarjetaDato titulo="ORDEN" semilla={0.52} valor={vectorCatalogo?.orden || SIN_DATO} />
                    <TarjetaDato titulo="FAMILIA" semilla={0.67} valor={vectorCatalogo?.familia || SIN_DATO} />
                    <TarjetaDato
                      titulo="CONFIANZA"
                      semilla={0.82}
                      valor={primera ? (
                        <div className="idv-confianza">
                          <strong>{porcentaje(primera.probabilidad)}</strong>
                          <div className="idv-barra"><div style={{ width: ancho(primera.probabilidad) }} /></div>
                        </div>
                      ) : SIN_DATO}
                    />
                  </div>

                  <div className="editorial-header-group idv-titulo">
                    <h1 className="editorial-common-name">{titulo}</h1>
                    <h2 className="editorial-scientific-name">{subtitulo}</h2>
                  </div>

                  <div className="dossier-bottom-cards">
                    <TarjetaGrande titulo="PROBABILIDADES" semilla={0.41}>
                      {resultado ? (
                        <div className="idv-grafica">
                          {resultado.ranking.slice(0, 5).map((e, i) => (
                            <div key={e.clase} className={`idv-grafica-fila${i === 0 ? ' is-primera' : ''}`} style={{ '--retraso': `${i * 80}ms` }}>
                              <span className="idv-texto" title={`${e.comun} (${e.cientifico})`}>{e.comun}</span>
                              <div className="idv-grafica-pista"><div style={{ width: ancho(e.probabilidad) }} /></div>
                              <span className="idv-grafica-valor">{porcentaje(e.probabilidad)}</span>
                            </div>
                          ))}
                        </div>
                      ) : <div className="idv-vacio">{SIN_DATO}</div>}
                    </TarjetaGrande>

                    <TarjetaGrande titulo="ENFERMEDADES" semilla={0.37}>
                      {enfermedades.length > 0 ? enfermedades.map((item, i) => (
                        <div key={i} className="idv-fila">
                          <span className="idv-texto">{item.enfermedad}</span>
                          <span>{item.tipo}</span>
                        </div>
                      )) : <div className="idv-vacio">{SIN_DATO}</div>}
                      {seguro && (vectorCatalogo ? (
                        <Link className="idv-ficha" to={`/explorar-vectores?vector=${encodeURIComponent(vectorCatalogo.id)}`}>
                          VER FICHA COMPLETA →
                        </Link>
                      ) : (
                        <span className="idv-ficha is-deshabilitada">FICHA NO DISPONIBLE</span>
                      ))}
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
