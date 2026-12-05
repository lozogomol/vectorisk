import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';

import SharedDashboardBar from '../../../shared/SharedDashboardBar';
import SpaceGL from '../../welcome/fondo/SpaceGL';
import Spinner from '../../../shared/Spinner';
import { obtenerVectores } from '../explorar_vectores/explorarVectoresService';
import { identificar, cargarModelo, buscarEnCatalogo } from './identificador';
import '../../dashboard/Dashboard.css';
import './identificar_vectores.css';

const porcentaje = (p) => `${(p * 100).toFixed(1)} %`;

// Enfermedades del catálogo ("Dengue\nZika" + tipos) -> ["Dengue (viral)", "Zika"]
const listaEnfermedades = (vector) => {
  const enf = (vector?.enfermedades || '').split(/[\n,;]+/).map((s) => s.trim()).filter(Boolean);
  const tipos = (vector?.tipo_enfermedad || '').split(/[\n,;]+/).map((s) => s.trim());
  return enf.map((e, i) => (tipos[i] ? `${e} (${tipos[i]})` : e));
};

// Tarjeta con encabezado de galaxia y texto dorado; contenido blanco
function Tarjeta({ titulo, semilla, className = '', children }) {
  return (
    <section className={`idv-tarjeta ${className}`}>
      <header className="idv-encabezado">
        <SpaceGL seed={semilla} />
        {titulo}
      </header>
      <div className="idv-cuerpo">{children}</div>
    </section>
  );
}

function Barra({ valor, chica = false }) {
  return (
    <div className={`idv-barra${chica ? ' idv-barra-chica' : ''}`}>
      <div className="idv-barra-relleno" style={{ width: `${Math.max(0, Math.min(1, valor)) * 100}%` }} />
    </div>
  );
}

export default function IdentificarVectores() {
  const navigate = useNavigate();
  const inputArchivo = useRef(null);
  const inputCamara = useRef(null);
  const turno = useRef(0); // descarta resultados de imágenes anteriores

  const [imagenUrl, setImagenUrl] = useState(null);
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
      setError('El archivo no es una imagen.');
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
      if (miTurno === turno.current) setError('No se pudo analizar la imagen. Intenta con otra foto.');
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
    setResultado(null);
    setError('');
    setAnalizando(false);
  };

  const soltar = (e) => {
    e.preventDefault();
    setArrastrando(false);
    analizar(e.dataTransfer.files?.[0]);
  };

  const primera = resultado?.ranking[0];
  const vectorCatalogo = primera && resultado.seguro ? buscarEnCatalogo(primera, vectores) : null;
  const enfermedades = listaEnfermedades(vectorCatalogo);

  return (
    <div className="dashboard-page identificar-vectores-root">
      <SharedDashboardBar />

      <main className="dashboard-content">
        <div className="dashboard-frame">
          <div className="idv-contenido">

            {/* COLUMNA IZQUIERDA: IMAGEN Y BOTONES */}
            <div className="idv-columna idv-columna-imagen">
              <Tarjeta titulo="IMAGEN" semilla={0.82} className="idv-tarjeta-imagen">
                <div
                  className={`idv-escenario${arrastrando ? ' is-arrastrando' : ''}`}
                  onDragOver={(e) => { e.preventDefault(); setArrastrando(true); }}
                  onDragLeave={() => setArrastrando(false)}
                  onDrop={soltar}
                  onClick={() => !imagenUrl && inputArchivo.current?.click()}
                  role={imagenUrl ? undefined : 'button'}
                  tabIndex={imagenUrl ? undefined : 0}
                  onKeyDown={(e) => { if (!imagenUrl && (e.key === 'Enter' || e.key === ' ')) inputArchivo.current?.click(); }}
                >
                  <SpaceGL seed={0.41} />
                  {imagenUrl ? (
                    <img src={imagenUrl} alt="Imagen a identificar" className="idv-foto" />
                  ) : (
                    <span className="idv-indicacion">ARRASTRA UNA IMAGEN AQUÍ<br />O ELIGE UNA OPCIÓN ABAJO</span>
                  )}
                  {analizando && <Spinner capa />}
                </div>
              </Tarjeta>

              <div className="idv-botones">
                <button type="button" className="idv-boton" onClick={() => inputArchivo.current?.click()}>
                  <SpaceGL seed={0.52} />
                  SUBIR IMAGEN
                </button>
                <button type="button" className="idv-boton" onClick={() => inputCamara.current?.click()}>
                  <SpaceGL seed={0.67} />
                  TOMAR FOTO
                </button>
                <button type="button" className="idv-boton" onClick={limpiar} disabled={!imagenUrl}>
                  <SpaceGL seed={0.37} />
                  LIMPIAR
                </button>
              </div>

              <input ref={inputArchivo} type="file" accept="image/*" onChange={alElegir} hidden />
              <input ref={inputCamara} type="file" accept="image/*" capture="environment" onChange={alElegir} hidden />
            </div>

            {/* COLUMNA DERECHA: RESULTADO, TOP 3 Y FICHA */}
            <div className="idv-columna">
              <Tarjeta titulo="RESULTADO" semilla={0.52} className="idv-tarjeta-resultado">
                {error ? (
                  <p className="idv-aviso">{error}</p>
                ) : analizando ? (
                  <div className="idv-cargando"><Spinner claro /></div>
                ) : !resultado ? (
                  <p className="idv-vacio">SUBE O TOMA UNA FOTO DEL VECTOR PARA IDENTIFICARLO</p>
                ) : resultado.seguro ? (
                  <div className="idv-principal">
                    <strong className="idv-nombre-comun">{primera.comun}</strong>
                    <em className="idv-nombre-cientifico">{primera.cientifico}</em>
                    <div className="idv-confianza">
                      <span>CONFIANZA</span>
                      <strong>{porcentaje(primera.probabilidad)}</strong>
                    </div>
                    <Barra valor={primera.probabilidad} />
                  </div>
                ) : (
                  <div className="idv-principal">
                    <strong className="idv-aviso">NO SE PUDO IDENTIFICAR CON SEGURIDAD</strong>
                    <p className="idv-nota">Prueba con una foto más nítida, de cerca y con el vector centrado. Abajo se ve lo que pensó el modelo.</p>
                  </div>
                )}
              </Tarjeta>

              <Tarjeta titulo="TOP 3" semilla={0.67} className="idv-tarjeta-top">
                {resultado ? (
                  <ol className="idv-top">
                    {resultado.ranking.slice(0, 3).map((e) => (
                      <li key={e.clase}>
                        <div className="idv-top-fila">
                          <span className="idv-top-nombre">
                            {e.comun} <em>{e.cientifico}</em>
                          </span>
                          <strong>{porcentaje(e.probabilidad)}</strong>
                        </div>
                        <Barra valor={e.probabilidad} chica />
                      </li>
                    ))}
                  </ol>
                ) : (
                  <p className="idv-vacio">{analizando ? '' : 'SIN RESULTADOS TODAVÍA'}</p>
                )}
              </Tarjeta>

              <Tarjeta titulo="FICHA" semilla={0.82} className="idv-tarjeta-ficha">
                {primera && resultado.seguro ? (
                  <>
                    {vectorCatalogo ? (
                      <dl className="idv-datos">
                        <div><dt>ORDEN</dt><dd>{vectorCatalogo.orden || 'SIN ASIGNAR'}</dd></div>
                        <div><dt>FAMILIA</dt><dd>{vectorCatalogo.familia || 'SIN ASIGNAR'}</dd></div>
                        <div><dt>ENFERMEDADES</dt><dd>{enfermedades.length ? enfermedades.join(', ') : 'SIN ASIGNAR'}</dd></div>
                      </dl>
                    ) : (
                      <p className="idv-vacio">ESTE VECTOR AÚN NO ESTÁ EN EL CATÁLOGO DE EXPLORAR VECTORES</p>
                    )}
                    <button
                      type="button"
                      className="idv-boton idv-boton-ficha"
                      disabled={!vectorCatalogo}
                      onClick={() => navigate(`/explorar-vectores?vector=${encodeURIComponent(vectorCatalogo.id)}`)}
                    >
                      <SpaceGL seed={0.41} />
                      {vectorCatalogo ? 'VER FICHA' : 'FICHA NO DISPONIBLE'}
                    </button>
                  </>
                ) : (
                  <p className="idv-vacio">{analizando ? '' : 'LA FICHA APARECE CUANDO SE IDENTIFICA EL VECTOR'}</p>
                )}
              </Tarjeta>
            </div>

          </div>
        </div>
      </main>
    </div>
  );
}
