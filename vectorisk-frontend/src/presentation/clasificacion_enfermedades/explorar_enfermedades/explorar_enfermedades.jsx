import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';

import SharedDashboardBar from '../../../shared/SharedDashboardBar';
import SpaceGL from '../../welcome/fondo/SpaceGL';
import Spinner from '../../../shared/Spinner';
import { useAuth } from '../../../contexts/AuthContext';
import { obtenerVectores } from '../../clasificacion_vectores/explorar_vectores/explorarVectoresService';
import MapaCalorFijo from '../../mapa_geografico/bolivia/MapaCalorFijo';
import LineaTiempo from './linea_tiempo';
import { useMapaEnfermedad } from './mapaEnfermedad';
import { obtenerEnfermedades, crearEnfermedad, actualizarEnfermedad, eliminarEnfermedad } from './enfermedadesService';
import '../../dashboard/Dashboard.css';
// Mismo diseño que el ABM de /explorar-vectores: se reutilizan sus clases y su CSS
import '../../clasificacion_vectores/explorar_vectores/explorar_vectores.css';
import './explorar_enfermedades.css';

// ---- Textos de los campos con opciones (mismos valores que el modelo Enfermedad) ----
const VACUNA = { SI: 'SÍ', NO: 'NO', EN_DESARROLLO: 'EN DESARROLLO' };
const TRATAMIENTO = { SI: 'SÍ', SOLO_SINTOMAS: 'SOLO SÍNTOMAS', SIN_TRATAMIENTO: 'SIN TRATAMIENTO ESPECÍFICO' };
const FRASE_SILENCIO = 'La enfermedad avanza sin causar molestias.';

const normalizar = (t) => String(t || '').normalize('NFD').replace(/[̀-ͯ]/g, '').trim().toLowerCase();
const aSlug = (t) => normalizar(t).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
// Síntomas reales de la fase ("Sin síntomas" no cuenta)
const sintomasDe = (fase) => (fase?.sintomas || []).filter((s) => s && normalizar(s) !== 'sin sintomas');

const FORMULARIO_VACIO = {
  nombre: '', tipo: '', agente_causal: '', vacuna: '', tratamiento: '',
  fases: [{ nombre: '', duracion: '', sintomas: [], descripcion: '' }],
  vectores: [],
};

// Tarjeta chica de arriba (como ORDEN / FAMILIA en /explorar-vectores)
function TarjetaDato({ titulo, semilla, children }) {
  return (
    <div className="spec-editorial-card dossier-stat-card">
      <span><SpaceGL seed={semilla} />{titulo}</span>
      <div className="exe-valor">{children}</div>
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

// Texto clickeable dentro de una tarjeta blanca (un <button> lo pinta de blanco la regla global de bolivia.css)
function Accion({ children, onClick, titulo, className = '' }) {
  return (
    <span
      role="button"
      tabIndex={0}
      title={titulo}
      className={`exe-accion ${className}`}
      onClick={onClick}
      onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onClick(); } }}
    >
      {children}
    </span>
  );
}

// Botón cuadrado de la columna derecha (mismos íconos que el ABM de vectores)
function BotonLateral({ titulo, onClick, disabled, children }) {
  return (
    <button className="rect-btn" type="button" onClick={onClick} disabled={disabled} aria-label={titulo} title={titulo}>
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">{children}</svg>
    </button>
  );
}

export default function ExplorarEnfermedades() {
  const navigate = useNavigate();
  const [parametros, setParametros] = useSearchParams();
  const { canEditCreateDelete } = useAuth();
  const mapaRef = useRef(null);

  const [enfermedades, setEnfermedades] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [errorCarga, setErrorCarga] = useState(null);
  const [vectoresBD, setVectoresBD] = useState([]);
  const [fase, setFase] = useState(0);              // fase elegida en la línea de tiempo
  const [modo, setModo] = useState('ver');          // 'ver' | 'crear' | 'editar'
  const [form, setForm] = useState(FORMULARIO_VACIO);
  const [guardando, setGuardando] = useState(false);
  const [imagenMapa, setImagenMapa] = useState(null); // copia del mapa para el PDF

  const cargar = useCallback(async () => {
    try {
      setEnfermedades(await obtenerEnfermedades());
      setErrorCarga(null);
    } catch (error) {
      setErrorCarga(error.status === 401
        ? 'INICIA SESIÓN PARA VER LAS ENFERMEDADES'
        : 'NO SE PUDIERON CARGAR LAS ENFERMEDADES');
    } finally {
      setCargando(false);
    }
  }, []);

  useEffect(() => { cargar(); }, [cargar]);
  // Vectores de la base: para elegirlos al crear o editar
  useEffect(() => { obtenerVectores().then(setVectoresBD).catch(() => setVectoresBD([])); }, []);

  // Enfermedad actual: ?enfermedad=ID o ?enfermedad=nombre-en-minusculas (por ejemplo chagas)
  const pedida = parametros.get('enfermedad');
  const indicePedido = enfermedades.findIndex((e) => String(e.id) === pedida || aSlug(e.nombre) === pedida);
  const indice = indicePedido >= 0 ? indicePedido : 0;
  const actual = enfermedades[indice] || null;

  const irA = (nuevo) => {
    const n = enfermedades.length;
    if (!n) return;
    setParametros({ enfermedad: aSlug(enfermedades[((nuevo % n) + n) % n].nombre) }, { replace: true });
  };

  // Al cambiar de enfermedad vuelve a quedar elegida la primera fase
  useEffect(() => { setFase(0); }, [actual?.id]);

  // Lo que se muestra: la enfermedad actual o, al crear/editar, lo que se va escribiendo
  const enEdicion = modo !== 'ver';
  const mostrada = enEdicion ? form : actual;
  const fases = mostrada?.fases || [];
  const faseActual = fases[Math.min(fase, fases.length - 1)];
  const vectoresMostrados = (mostrada?.vectores || []).filter((v) => v.nombre_cientifico);

  // ---- Mapa: dónde puede estar hoy, según sus vectores ----
  const nombresVectores = useMemo(() => vectoresMostrados.map((v) => v.nombre_cientifico), [vectoresMostrados]);
  const mapa = useMapaEnfermedad(nombresVectores);

  // ---- ABM ----
  const abrirCrear = () => {
    setForm(FORMULARIO_VACIO);
    setFase(0);
    setModo('crear');
  };
  const abrirEditar = () => {
    if (!actual) return;
    setForm({
      nombre: actual.nombre, tipo: actual.tipo, agente_causal: actual.agente_causal,
      vacuna: actual.vacuna, tratamiento: actual.tratamiento,
      // se recuerda la duración original para conservar los días si no cambia
      fases: (actual.fases.length ? actual.fases : FORMULARIO_VACIO.fases).map((f) => ({ ...f, sintomas: sintomasDe(f), original: f.duracion })),
      vectores: actual.vectores.map((v) => ({ ...v })),
    });
    setFase(0);
    setModo('editar');
  };
  const cancelar = () => { setModo('ver'); setFase(0); };

  const cambiar = (campo, valor) => setForm((f) => ({ ...f, [campo]: valor }));
  const cambiarFase = (i, campo, valor) => setForm((f) => ({ ...f, fases: f.fases.map((x, k) => (k === i ? { ...x, [campo]: valor } : x)) }));
  const agregarFase = () => {
    setForm((f) => ({ ...f, fases: [...f.fases, { nombre: '', duracion: '', sintomas: [], descripcion: '' }] }));
    setFase(form.fases.length);
  };
  const quitarFase = (i) => {
    setForm((f) => ({ ...f, fases: f.fases.filter((_, k) => k !== i) }));
    setFase((s) => Math.max(0, s >= i ? s - 1 : s));
  };
  const cambiarSintoma = (k, valor) => {
    const lista = [...(faseActual?.sintomas || [])];
    lista[k] = valor;
    cambiarFase(Math.min(fase, form.fases.length - 1), 'sintomas', lista);
  };
  const agregarVector = (id) => {
    const v = vectoresBD.find((x) => String(x.id) === String(id));
    if (!v || form.vectores.some((x) => normalizar(x.nombre_cientifico) === normalizar(v.nombre_cientifico))) return;
    cambiar('vectores', [...form.vectores, { vector: v.id, nombre_cientifico: v.nombre_cientifico, nombre_comun: v.nombre_comun || '', transmision: 'PICADURA' }]);
  };
  const cambiarVector = (i, campo, valor) => cambiar('vectores', form.vectores.map((x, k) => (k === i ? { ...x, [campo]: valor } : x)));
  const quitarVector = (i) => cambiar('vectores', form.vectores.filter((_, k) => k !== i));

  const guardar = async () => {
    if (!form.nombre.trim()) { alert('Escribe el nombre de la enfermedad.'); return; }
    const fasesValidas = form.fases.filter((f) => f.nombre.trim());
    if (!fasesValidas.length) { alert('Agrega al menos una fase con su nombre.'); return; }
    const datos = {
      nombre: form.nombre.trim(),
      tipo: form.tipo.trim(),
      agente_causal: form.agente_causal.trim(),
      vacuna: form.vacuna,
      tratamiento: form.tratamiento,
      fases: fasesValidas.map((f) => ({
        nombre: f.nombre.trim(),
        duracion: f.duracion.trim(),
        sintomas: (f.sintomas || []).map((s) => s.trim()).filter(Boolean),
        descripcion: (f.descripcion || '').trim(),
        // si no cambió la duración se conservan los días; si cambió, el backend los calcula del texto
        ...(f.original !== undefined && f.original === f.duracion && f.dias ? { dias: f.dias } : {}),
      })),
      vectores: form.vectores.map((v) => ({
        vector: v.vector ?? null, nombre_cientifico: v.nombre_cientifico, nombre_comun: v.nombre_comun || '', transmision: (v.transmision || '').trim(),
      })),
    };
    setGuardando(true);
    try {
      const guardada = modo === 'crear' ? await crearEnfermedad(datos) : await actualizarEnfermedad(actual.id, datos);
      alert(modo === 'crear' ? 'Enfermedad registrada exitosamente.' : 'Enfermedad actualizada exitosamente.');
      await cargar();
      setModo('ver');
      setParametros({ enfermedad: aSlug(guardada.nombre) }, { replace: true });
    } catch (error) {
      alert(error.message || 'Ocurrió un error al guardar.');
    } finally {
      setGuardando(false);
    }
  };

  const eliminar = async () => {
    if (!actual) return;
    if (!window.confirm(`¿Deseas eliminar "${actual.nombre}" del catálogo?`)) return;
    try {
      await eliminarEnfermedad(actual.id);
      alert('Enfermedad eliminada.');
      setParametros({}, { replace: true });
      await cargar();
    } catch (error) {
      alert(error.message || 'Error al eliminar la enfermedad.');
    }
  };

  // ---- PDF: la página tal cual (mapa como imagen, línea de tiempo, síntomas y vectores) ----
  const generarPdf = async () => {
    const url = await mapaRef.current?.capturar();
    if (url) {
      const img = new Image();
      img.src = url;
      await img.decode().catch(() => {});
    }
    setImagenMapa(url || null);
    requestAnimationFrame(() => requestAnimationFrame(() => window.print()));
  };

  const ficha = (v) => v.vector && navigate(`/explorar-vectores?vector=${encodeURIComponent(v.vector)}`);

  // ---- Contenido de la tarjeta SÍNTOMAS ----
  const sintomasVer = sintomasDe(faseActual);
  const tarjetaSintomas = enEdicion ? (
    <div className="exe-filas">
      {faseActual ? (
        <>
          <div className="exe-subtitulo">{faseActual.nombre || 'FASE SIN NOMBRE'}</div>
          {[...(faseActual.sintomas || []), ''].map((s, k) => (
            <input
              key={k}
              className="exe-input"
              value={s}
              placeholder={k === (faseActual.sintomas || []).length ? 'AGREGAR SÍNTOMA' : 'SÍNTOMA'}
              onChange={(e) => cambiarSintoma(k, e.target.value)}
            />
          ))}
          {!sintomasDe(faseActual).length && (
            <input
              className="exe-input exe-input-frase"
              value={faseActual.descripcion || ''}
              placeholder="Frase del periodo silencioso (por ejemplo: el parásito se multiplica sin causar molestias)"
              onChange={(e) => cambiarFase(Math.min(fase, form.fases.length - 1), 'descripcion', e.target.value)}
            />
          )}
        </>
      ) : <div className="exe-vacio">AGREGA UNA FASE EN LA LÍNEA DE TIEMPO</div>}
    </div>
  ) : sintomasVer.length ? (
    <div key={`${actual?.id}-${fase}`} className="exe-filas exe-aparece">
      {sintomasVer.map((s) => <div key={s} className="exe-fila"><span>{s}</span></div>)}
    </div>
  ) : faseActual ? (
    <div key={`${actual?.id}-${fase}`} className="exe-filas exe-aparece">
      <div className="exe-fila exe-silencio"><span>PERIODO SILENCIOSO</span></div>
      <p className="exe-detalle-texto">{faseActual.descripcion || FRASE_SILENCIO}</p>
    </div>
  ) : <div className="exe-vacio">SIN FASES REGISTRADAS</div>;

  // ---- Contenido de la tarjeta VECTORES ----
  const opcionesVector = vectoresBD.filter((v) => !form.vectores.some((x) => normalizar(x.nombre_cientifico) === normalizar(v.nombre_cientifico)));
  const tarjetaVectores = enEdicion ? (
    <div className="exe-filas">
      {form.vectores.map((v, i) => (
        <div key={v.nombre_cientifico} className="exe-vector-edicion">
          <div className="exe-fila">
            <span>{v.nombre_comun || v.nombre_cientifico}</span>
            <em>{v.nombre_cientifico}</em>
            <Accion titulo="Quitar vector" className="exe-quitar" onClick={() => quitarVector(i)}>×</Accion>
          </div>
          <input className="exe-input exe-input-chico" value={v.transmision || ''} placeholder="CÓMO TRANSMITE (POR EJEMPLO: PICADURA)" onChange={(e) => cambiarVector(i, 'transmision', e.target.value)} />
        </div>
      ))}
      <select className="exe-input exe-select" value="" onChange={(e) => agregarVector(e.target.value)} aria-label="Agregar vector">
        <option value="">{opcionesVector.length ? '+ AGREGAR VECTOR DE LA BASE' : 'NO HAY MÁS VECTORES EN LA BASE'}</option>
        {opcionesVector.map((v) => <option key={v.id} value={v.id}>{(v.nombre_comun || v.nombre_cientifico).toUpperCase()} · {v.nombre_cientifico}</option>)}
      </select>
    </div>
  ) : vectoresMostrados.length ? (
    <div key={actual?.id} className="exe-filas exe-aparece">
      {vectoresMostrados.map((v) => (
        // div con rol de botón: la regla global de botones de bolivia.css los pinta de blanco
        <div
          key={v.nombre_cientifico}
          role="button"
          tabIndex={v.vector ? 0 : -1}
          aria-disabled={!v.vector}
          className={`exe-vector${v.vector ? '' : ' is-sin-ficha'}`}
          onClick={() => ficha(v)}
          onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); ficha(v); } }}
          title={v.vector ? `Ver ficha de ${v.nombre_comun || v.nombre_cientifico}` : 'Ficha no disponible'}
        >
          <div className="exe-fila"><span>{v.nombre_comun || v.nombre_cientifico}</span><em>{v.nombre_cientifico}</em></div>
          {v.transmision && <small className="exe-transmision">{v.transmision}</small>}
        </div>
      ))}
    </div>
  ) : <div className="exe-vacio">NINGÚN VECTOR REGISTRADO</div>;

  // ---- Tarjeta LÍNEA DE TIEMPO ----
  const tarjetaTiempo = enEdicion ? (
    <div className="exe-filas exe-fases-edicion">
      {form.fases.map((f, i) => (
        <div key={i} className={`exe-fase-edicion${i === fase ? ' is-seleccionada' : ''}`} onFocus={() => setFase(i)} onClick={() => setFase(i)}>
          <span className="exe-fase-numero">{i + 1}</span>
          <input className="exe-input" value={f.nombre} placeholder="NOMBRE DE LA FASE" onChange={(e) => cambiarFase(i, 'nombre', e.target.value)} />
          <input className="exe-input exe-input-duracion" value={f.duracion} placeholder="DURACIÓN (7–14 DÍAS)" onChange={(e) => cambiarFase(i, 'duracion', e.target.value)} />
          <Accion titulo="Quitar fase" className="exe-quitar" onClick={() => quitarFase(i)}>×</Accion>
        </div>
      ))}
      <Accion titulo="Agregar fase" className="exe-agregar" onClick={agregarFase}>+ AGREGAR FASE</Accion>
    </div>
  ) : fases.length ? (
    <LineaTiempo key={actual?.id} fases={fases} seleccion={Math.min(fase, fases.length - 1)} onSeleccionar={setFase} />
  ) : <div className="exe-vacio">SIN FASES REGISTRADAS</div>;

  const presencia = mapa.cargando ? '' : mapa.presentes.length ? `PRESENTE EN: ${mapa.presentes.join(' · ')}` : 'SIN REGISTROS ACTUALES';
  const hayContenido = enEdicion || actual;

  return (
    <div className="dashboard-page explorar-vectores-root explorar-enfermedades-root">
      <SharedDashboardBar />

      <main className="dashboard-content">
        <div className="dashboard-frame" style={{ padding: 0, position: 'relative', overflow: 'hidden' }}>
          <div className="explorar-frame-container">
            <div className="editorial-body-content">
              {cargando ? (
                <Spinner capa claro />
              ) : !hayContenido ? (
                /* Sin enfermedades o sin sesión: mismo estado vacío que el ABM de vectores */
                <div className="editorial-empty-state fade-in">
                  <h3 className="empty-state-title">{errorCarga || 'NO HAY ENFERMEDADES EN EL CATÁLOGO'}</h3>
                  {!errorCarga && canEditCreateDelete && (
                    <Accion className="exe-agregar" onClick={abrirCrear}>+ REGISTRAR NUEVA ENFERMEDAD</Accion>
                  )}
                </div>
              ) : (
                <div className={`magazine-spread fade-in${enEdicion ? ' is-editando' : ''}`}>

                  {/* IZQUIERDA: MAPA DE CALOR DE LA ENFERMEDAD (el mismo componente de /bolivia) */}
                  <div className="specimen-stage-frame exe-marco-mapa">
                    <SpaceGL seed={0.82} />
                    <div key={presencia} className="exe-presencia exe-aparece">{presencia}</div>
                    <div className="specimen-image-container exe-mapa">
                      <MapaCalorFijo ref={mapaRef} superficie={mapa.superficie} grises={mapa.grises} cargando={mapa.cargando} />
                      {imagenMapa && <img className="exe-mapa-impresion" src={imagenMapa} alt="Mapa de la enfermedad" />}
                    </div>
                  </div>

                  {/* DERECHA: BOTONES SEGÚN EL ROL (como en el ABM de vectores) */}
                  <div className="top-right-stack">
                    <SpaceGL seed={0.67} />
                    {!enEdicion ? (
                      <>
                        <BotonLateral titulo="Enfermedad anterior" onClick={() => irA(indice - 1)} disabled={enfermedades.length < 2}>
                          <polyline points="18 15 12 9 6 15" />
                        </BotonLateral>
                        <BotonLateral titulo="Enfermedad siguiente" onClick={() => irA(indice + 1)} disabled={enfermedades.length < 2}>
                          <polyline points="6 9 12 15 18 9" />
                        </BotonLateral>
                        {canEditCreateDelete && (
                          <>
                            <BotonLateral titulo="Registrar nueva enfermedad (solo Administrador)" onClick={abrirCrear}>
                              <line x1="12" y1="5" x2="12" y2="19" /><line x1="5" y1="12" x2="19" y2="12" />
                            </BotonLateral>
                            <BotonLateral titulo="Modificar enfermedad actual (solo Administrador)" onClick={abrirEditar} disabled={!actual}>
                              <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" />
                              <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" />
                            </BotonLateral>
                            <BotonLateral titulo="Eliminar enfermedad actual (solo Administrador)" onClick={eliminar} disabled={!actual}>
                              <polyline points="3 6 5 6 21 6" />
                              <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
                            </BotonLateral>
                          </>
                        )}
                        <BotonLateral titulo="Generar PDF" onClick={generarPdf} disabled={!actual}>
                          <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                          <polyline points="14 2 14 8 20 8" />
                          <line x1="16" y1="13" x2="8" y2="13" /><line x1="16" y1="17" x2="8" y2="17" />
                          <polyline points="10 9 9 9 8 9" />
                        </BotonLateral>
                      </>
                    ) : (
                      <>
                        <BotonLateral titulo={modo === 'crear' ? 'Guardar nueva enfermedad' : 'Guardar cambios'} onClick={guardar} disabled={guardando}>
                          <polyline points="20 6 9 17 4 12" />
                        </BotonLateral>
                        <BotonLateral titulo="Cancelar y volver a la vista" onClick={cancelar} disabled={guardando}>
                          <line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" />
                        </BotonLateral>
                      </>
                    )}
                  </div>

                  {/* CENTRO: TARJETAS, NOMBRE, LÍNEA DE TIEMPO, SÍNTOMAS Y VECTORES */}
                  <div className="editorial-dossier">
                    <div key={enEdicion ? 'edicion' : actual?.id} className="dossier-top-cards exe-aparece">
                      <TarjetaDato titulo="TIPO" semilla={0.52}>
                        {enEdicion
                          ? <input className="exe-input exe-centrado" value={form.tipo} placeholder="TIPO" onChange={(e) => cambiar('tipo', e.target.value)} />
                          : actual.tipo}
                      </TarjetaDato>
                      <TarjetaDato titulo="VACUNA" semilla={0.67}>
                        {enEdicion ? (
                          <select className="exe-input exe-select exe-centrado" value={form.vacuna} onChange={(e) => cambiar('vacuna', e.target.value)} aria-label="Vacuna">
                            <option value="">ELEGIR</option>
                            {Object.entries(VACUNA).map(([k, t]) => <option key={k} value={k}>{t}</option>)}
                          </select>
                        ) : VACUNA[actual.vacuna]}
                      </TarjetaDato>
                      <TarjetaDato titulo="TRATAMIENTO" semilla={0.82}>
                        {enEdicion ? (
                          <select className="exe-input exe-select exe-centrado" value={form.tratamiento} onChange={(e) => cambiar('tratamiento', e.target.value)} aria-label="Tratamiento">
                            <option value="">ELEGIR</option>
                            {Object.entries(TRATAMIENTO).map(([k, t]) => <option key={k} value={k}>{t}</option>)}
                          </select>
                        ) : <span title={TRATAMIENTO[actual.tratamiento]}>{TRATAMIENTO[actual.tratamiento]}</span>}
                      </TarjetaDato>
                    </div>

                    <div key={enEdicion ? 't-edicion' : `t-${actual?.id}`} className="editorial-header-group exe-titulo exe-aparece">
                      {enEdicion ? (
                        <>
                          <input className="exe-input exe-input-nombre" value={form.nombre} placeholder="NOMBRE DE LA ENFERMEDAD" onChange={(e) => cambiar('nombre', e.target.value)} />
                          <input className="exe-input exe-input-agente" value={form.agente_causal} placeholder="AGENTE CAUSAL" onChange={(e) => cambiar('agente_causal', e.target.value)} />
                        </>
                      ) : (
                        <>
                          <h1 className="editorial-common-name">{actual.nombre}</h1>
                          <h2 className="editorial-scientific-name">{actual.agente_causal}</h2>
                        </>
                      )}
                    </div>

                    <TarjetaGrande titulo="LÍNEA DE TIEMPO" semilla={0.45} className="exe-tarjeta-tiempo">{tarjetaTiempo}</TarjetaGrande>

                    <div className="dossier-bottom-cards">
                      <TarjetaGrande titulo="SÍNTOMAS" semilla={0.41}>{tarjetaSintomas}</TarjetaGrande>
                      <TarjetaGrande titulo="VECTORES" semilla={0.37}>{tarjetaVectores}</TarjetaGrande>
                    </div>
                  </div>

                </div>
              )}
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
