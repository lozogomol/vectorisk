import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';

import SharedDashboardBar from '../../../shared/SharedDashboardBar';
import SpaceGL from '../../welcome/fondo/SpaceGL';
import Spinner from '../../../shared/Spinner';
import { listaEnfermedades, mencionaEnfermedad } from '../../../shared/catalogoEnfermedades';
import { CATALOGO_VECTORES } from '../../../shared/catalogoVectores';
import { obtenerVectores } from '../../clasificacion_vectores/explorar_vectores/explorarVectoresService';
import { ESPECIES, buscarEnCatalogo } from '../../clasificacion_vectores/identificar_vectores/identificador';
import MapaCalorFijo from '../../mapa_geografico/bolivia/MapaCalorFijo';
import LineaTiempo from './linea_tiempo';
import '../../dashboard/Dashboard.css';
// Mismo diseño que el ABM de /explorar-vectores: se reutilizan sus clases y su CSS
import '../../clasificacion_vectores/explorar_vectores/explorar_vectores.css';
import './explorar_enfermedades.css';

// Tarjeta chica de arriba (como ORDEN / FAMILIA / CANTIDAD en /explorar-vectores)
function TarjetaDato({ titulo, semilla, valor }) {
  return (
    <div className="spec-editorial-card dossier-stat-card">
      <span><SpaceGL seed={semilla} />{titulo}</span>
      <div className="exe-valor" title={valor || undefined}>{valor}</div>
    </div>
  );
}

// Tarjeta con encabezado de galaxia y contenido blanco (como ENFERMEDADES en /explorar-vectores)
function TarjetaGrande({ titulo, semilla, className = '', children }) {
  return (
    <div className={`spec-editorial-card enfermedades-card ${className}`}>
      <span><SpaceGL seed={semilla} />{titulo}</span>
      <div className="exe-lista">{children}</div>
    </div>
  );
}

export default function ExplorarEnfermedades() {
  const navigate = useNavigate();
  const [parametros, setParametros] = useSearchParams();

  const [vectoresBD, setVectoresBD] = useState([]);
  const [cargandoBD, setCargandoBD] = useState(true);
  const [fase, setFase] = useState(0); // fase elegida en la línea de tiempo

  // Vectores de la base: aportan nombre/tipo de las enfermedades y los links a sus fichas
  useEffect(() => {
    obtenerVectores().then(setVectoresBD).catch(() => setVectoresBD([])).finally(() => setCargandoBD(false));
  }, []);

  const enfermedades = useMemo(() => listaEnfermedades(vectoresBD), [vectoresBD]);

  // Enfermedad actual: ?enfermedad=ID (por ejemplo ?enfermedad=chagas); si no, la primera
  const idPedido = parametros.get('enfermedad');
  const indicePedido = enfermedades.findIndex((e) => e.id === idPedido);
  const indice = indicePedido >= 0 ? indicePedido : 0;
  const enfermedad = enfermedades[indice];

  const irA = (nuevo) => {
    const n = enfermedades.length;
    setParametros({ enfermedad: enfermedades[((nuevo % n) + n) % n].id }, { replace: true });
  };

  // Al cambiar de enfermedad vuelve a quedar elegida la primera fase
  useEffect(() => { setFase(0); }, [enfermedad?.id]);

  // Vectores que la transmiten: los de la base que la mencionan y los del catálogo de vectores
  const vectores = useMemo(() => {
    if (!enfermedad) return [];
    const items = vectoresBD
      .filter((v) => mencionaEnfermedad(v.enfermedades, enfermedad))
      .map((v) => ({ clave: `bd-${v.id}`, comun: v.nombre_comun || v.nombre_cientifico, cientifico: v.nombre_cientifico, id: v.id }));
    ESPECIES.forEach((esp) => {
      const cat = CATALOGO_VECTORES[esp.clase];
      if (!cat || !mencionaEnfermedad(cat.enfermedades.map((e) => e.enfermedad).join(','), enfermedad)) return;
      const bd = buscarEnCatalogo(esp, vectoresBD);
      if (bd && items.some((i) => i.id === bd.id)) return;
      items.push({ clave: esp.clase, comun: bd?.nombre_comun || cat.comun, cientifico: bd?.nombre_cientifico || cat.cientifico, id: bd?.id ?? null });
    });
    return items;
  }, [enfermedad, vectoresBD]);

  if (!enfermedad) return null;

  const fases = enfermedad.fases || [];
  const faseActual = fases[fase] || fases[0];
  // Síntomas de la fase elegida (si la enfermedad no tiene fases, los síntomas generales)
  const sintomas = faseActual?.sintomas?.length ? faseActual.sintomas : enfermedad.sintomas || [];
  const ficha = (v) => v.id !== null && navigate(`/explorar-vectores?vector=${encodeURIComponent(v.id)}`);

  return (
    <div className="dashboard-page explorar-vectores-root explorar-enfermedades-root">
      <SharedDashboardBar />

      <main className="dashboard-content">
        <div className="dashboard-frame" style={{ padding: 0, position: 'relative', overflow: 'hidden' }}>
          <div className="explorar-frame-container">
            <div className="editorial-body-content">
              <div className="magazine-spread fade-in">

                {/* IZQUIERDA: MAPA DE CALOR FIJO (el mismo de /bolivia) */}
                <div className="specimen-stage-frame">
                  <SpaceGL seed={0.82} />
                  <div className="specimen-image-container exe-mapa">
                    <MapaCalorFijo />
                  </div>
                </div>

                {/* DERECHA: ▲ ▼ Y PDF */}
                <div className="top-right-stack">
                  <SpaceGL seed={0.67} />
                  <button className="rect-btn" type="button" onClick={() => irA(indice - 1)} disabled={enfermedades.length < 2} aria-label="Enfermedad anterior" title="Enfermedad anterior">
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="18 15 12 9 6 15" /></svg>
                  </button>
                  <button className="rect-btn" type="button" onClick={() => irA(indice + 1)} disabled={enfermedades.length < 2} aria-label="Enfermedad siguiente" title="Enfermedad siguiente">
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="6 9 12 15 18 9" /></svg>
                  </button>
                  <button className="rect-btn" type="button" onClick={() => window.print()} aria-label="Generar PDF" title="Generar PDF">
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                      <polyline points="14 2 14 8 20 8" />
                      <line x1="16" y1="13" x2="8" y2="13" />
                      <line x1="16" y1="17" x2="8" y2="17" />
                      <polyline points="10 9 9 9 8 9" />
                    </svg>
                  </button>
                </div>

                {/* CENTRO: TARJETAS, NOMBRE, LÍNEA DE TIEMPO, SÍNTOMAS Y VECTORES */}
                <div className="editorial-dossier">
                  <div key={enfermedad.id} className="dossier-top-cards exe-aparece">
                    <TarjetaDato titulo="TIPO" semilla={0.52} valor={enfermedad.tipo} />
                    <TarjetaDato titulo="AGENTE CAUSAL" semilla={0.67} valor={enfermedad.agente} />
                    <TarjetaDato titulo="TRANSMISIÓN" semilla={0.82} valor={enfermedad.transmision} />
                  </div>

                  <div key={`t-${enfermedad.id}`} className="editorial-header-group exe-titulo exe-aparece">
                    <h1 className="editorial-common-name">{enfermedad.nombre}</h1>
                    <h2 className="editorial-scientific-name">{enfermedad.agente}</h2>
                  </div>

                  <TarjetaGrande titulo="LÍNEA DE TIEMPO" semilla={0.45} className="exe-tarjeta-tiempo">
                    {/* key: al cambiar de enfermedad la línea se vuelve a dibujar */}
                    <LineaTiempo key={enfermedad.id} fases={fases} seleccion={fase} onSeleccionar={setFase} />
                  </TarjetaGrande>

                  <div className="dossier-bottom-cards">
                    <TarjetaGrande titulo="SÍNTOMAS" semilla={0.41}>
                      <div key={`${enfermedad.id}-${fase}`} className="exe-filas exe-aparece">
                        {sintomas.map((s) => <div key={s} className="exe-fila"><span>{s}</span></div>)}
                      </div>
                    </TarjetaGrande>

                    <TarjetaGrande titulo="VECTORES" semilla={0.37}>
                      {cargandoBD ? (
                        <Spinner capa claro />
                      ) : (
                        <div key={enfermedad.id} className="exe-filas exe-aparece">
                          {vectores.map((v) => (
                            // div con rol de botón: la regla global de botones de bolivia.css los pinta de blanco
                            <div
                              key={v.clave}
                              role="button"
                              tabIndex={v.id === null ? -1 : 0}
                              aria-disabled={v.id === null}
                              className={`exe-fila exe-vector${v.id === null ? ' is-sin-ficha' : ''}`}
                              onClick={() => ficha(v)}
                              onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); ficha(v); } }}
                              title={v.id === null ? 'Ficha no disponible' : `Ver ficha de ${v.comun}`}
                            >
                              <span>{v.comun}</span>
                              <em>{v.cientifico}</em>
                            </div>
                          ))}
                        </div>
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
