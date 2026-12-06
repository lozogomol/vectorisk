import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { RefreshCw, Map as IconoMapa, Clock } from 'lucide-react';

import SharedDashboardBar from '../../../shared/SharedDashboardBar';
import SpaceGL from '../../welcome/fondo/SpaceGL';
import Spinner from '../../../shared/Spinner';
import { listaEnfermedades, mencionaEnfermedad } from '../../../shared/catalogoEnfermedades';
import { CATALOGO_VECTORES } from '../../../shared/catalogoVectores';
import { obtenerVectores } from '../../clasificacion_vectores/explorar_vectores/explorarVectoresService';
import { ESPECIES, buscarEnCatalogo } from '../../clasificacion_vectores/identificar_vectores/identificador';
import VistaCiclo from './vista_ciclo';
import VistaMapa, { NOMBRE_NIVEL } from './vista_mapa';
import VistaTiempo from './vista_tiempo';
import '../../dashboard/Dashboard.css';
// Mismo diseño que el ABM de /explorar-vectores: se reutilizan sus clases y su CSS
import '../../clasificacion_vectores/explorar_vectores/explorar_vectores.css';
import './explorar_enfermedades.css';

const sinTildes = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').trim();

const VISTAS = [
  { id: 'ciclo', titulo: 'Ciclo de transmisión', Icono: RefreshCw },
  { id: 'mapa', titulo: 'Mapa de Bolivia', Icono: IconoMapa },
  { id: 'tiempo', titulo: 'Línea de tiempo', Icono: Clock },
];

// Tarjeta chica de arriba (como ORDEN / FAMILIA / CANTIDAD en /explorar-vectores)
function TarjetaDato({ titulo, semilla, valor }) {
  return (
    <div className="spec-editorial-card dossier-stat-card">
      <span><SpaceGL seed={semilla} />{titulo}</span>
      <div className="exe-valor" title={valor || undefined}>{valor}</div>
    </div>
  );
}

// Tarjeta grande de abajo (como ENFERMEDADES / METAMORFOSIS en /explorar-vectores)
function TarjetaGrande({ titulo, semilla, children }) {
  return (
    <div className="spec-editorial-card enfermedades-card">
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
  const [vista, setVista] = useState('ciclo');
  const [seleccion, setSeleccion] = useState(null); // etapa, departamento o fase elegida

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

  // Al cambiar de enfermedad o de vista, la tarjeta DETALLE vuelve a los síntomas
  useEffect(() => { setSeleccion(null); }, [enfermedad?.id, vista]);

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

  // ---- Contenido de la tarjeta DETALLE según la vista y lo elegido ----
  let detalle;
  if (vista === 'ciclo' && seleccion !== null && enfermedad.ciclo[seleccion]) {
    const etapa = enfermedad.ciclo[seleccion];
    detalle = (
      <>
        <strong className="exe-detalle-titulo">{etapa.texto.replace('\n', ' ')}</strong>
        <p className="exe-detalle-texto">{etapa.detalle}</p>
      </>
    );
  } else if (vista === 'mapa' && seleccion) {
    const clave = Object.keys(enfermedad.departamentos).find((d) => sinTildes(d) === sinTildes(seleccion)) || seleccion;
    const info = enfermedad.departamentos[clave] || { nivel: 'sin-registro', nota: 'Sin información para este departamento.' };
    detalle = (
      <>
        <div className="exe-fila"><span>{clave}</span><span>{NOMBRE_NIVEL[info.nivel]}</span></div>
        <p className="exe-detalle-texto">{info.nota}</p>
      </>
    );
  } else if (vista === 'tiempo' && seleccion !== null && enfermedad.fases[seleccion]) {
    const fase = enfermedad.fases[seleccion];
    detalle = (
      <>
        <div className="exe-fila"><span>{fase.nombre}</span><span>{fase.duracion}</span></div>
        <div className="exe-filas">{fase.sintomas.map((s) => <div key={s} className="exe-fila"><span>{s}</span></div>)}</div>
      </>
    );
  } else {
    detalle = <div className="exe-filas">{enfermedad.sintomas.map((s) => <div key={s} className="exe-fila"><span>{s}</span></div>)}</div>;
  }

  const ficha = (v) => v.id !== null && navigate(`/explorar-vectores?vector=${encodeURIComponent(v.id)}`);

  return (
    <div className="dashboard-page explorar-vectores-root explorar-enfermedades-root">
      <SharedDashboardBar />

      <main className="dashboard-content">
        <div className="dashboard-frame" style={{ padding: 0, position: 'relative', overflow: 'hidden' }}>
          <div className="explorar-frame-container">
            <div className="editorial-body-content">
              <div className="magazine-spread fade-in">

                {/* IZQUIERDA: MARCO DE GALAXIA CON LA VISTA ACTIVA */}
                <div className="specimen-stage-frame">
                  <SpaceGL seed={0.82} />
                  <div className="specimen-image-container">
                    <div key={`${enfermedad.id}-${vista}`} className="exe-escenario exe-aparece">
                      {vista === 'ciclo' && <VistaCiclo etapas={enfermedad.ciclo} seleccion={seleccion} onSeleccionar={setSeleccion} />}
                      {vista === 'mapa' && <VistaMapa departamentos={enfermedad.departamentos} seleccion={seleccion} onSeleccionar={setSeleccion} />}
                      {vista === 'tiempo' && <VistaTiempo fases={enfermedad.fases} seleccion={seleccion} onSeleccionar={setSeleccion} />}
                    </div>
                  </div>
                </div>

                {/* DERECHA: ▲ ▼, VISTAS Y PDF */}
                <div className="top-right-stack">
                  <SpaceGL seed={0.67} />
                  <button className="rect-btn" type="button" onClick={() => irA(indice - 1)} disabled={enfermedades.length < 2} aria-label="Enfermedad anterior" title="Enfermedad anterior">
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="18 15 12 9 6 15" /></svg>
                  </button>
                  <button className="rect-btn" type="button" onClick={() => irA(indice + 1)} disabled={enfermedades.length < 2} aria-label="Enfermedad siguiente" title="Enfermedad siguiente">
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="6 9 12 15 18 9" /></svg>
                  </button>
                  {VISTAS.map(({ id, titulo, Icono }) => (
                    <button
                      key={id}
                      className={`rect-btn${vista === id ? ' is-activo' : ''}`}
                      type="button"
                      onClick={() => setVista(id)}
                      aria-label={titulo}
                      aria-pressed={vista === id}
                      title={titulo}
                    >
                      <Icono size={18} strokeWidth={2} />
                    </button>
                  ))}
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

                {/* CENTRO: TARJETAS, NOMBRE Y TARJETAS GRANDES */}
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

                  <div className="dossier-bottom-cards">
                    <TarjetaGrande titulo="DETALLE" semilla={0.41}>
                      <div key={`${enfermedad.id}-${vista}-${seleccion}`} className="exe-detalle exe-aparece">{detalle}</div>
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
