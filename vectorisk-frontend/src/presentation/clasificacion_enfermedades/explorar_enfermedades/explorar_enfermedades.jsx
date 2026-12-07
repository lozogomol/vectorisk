import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';

import SharedDashboardBar from '../../../shared/SharedDashboardBar';
import SpaceGL from '../../welcome/fondo/SpaceGL';
import Spinner from '../../../shared/Spinner';
import { useAuth } from '../../../contexts/AuthContext';
import MapaCalorFijo from '../../mapa_geografico/bolivia/MapaCalorFijo';
import LineaTiempo from './linea_tiempo';
import { useMapaEnfermedad } from './mapaEnfermedad';
import { obtenerVectores } from '../../clasificacion_vectores/explorar_vectores/explorarVectoresService';
import { COLOR_RIESGO } from '../../welcome/fondo/colores';
import { obtenerEnfermedades, crearEnfermedad, actualizarEnfermedad, eliminarEnfermedad } from './enfermedadesService';
import '../../dashboard/Dashboard.css';
// Mismo diseño que el ABM de /explorar-vectores: se reutilizan sus clases y su CSS
import '../../clasificacion_vectores/explorar_vectores/explorar_vectores.css';
import './explorar_enfermedades.css';

// ---- Valores cortos permitidos (mismos códigos que el modelo Enfermedad) ----
const TIPO = { VIRAL: 'VIRAL', PARASITARIA: 'PARASITARIA', BACTERIANA: 'BACTERIANA' };
const VACUNA = { SI: 'SÍ', NO: 'NO', EN_DESARROLLO: 'EN DESARROLLO' };
const TRATAMIENTO = { SI: 'SÍ', SINTOMATICO: 'SINTOMÁTICO', NO: 'NO' };

const normalizar = (t) => String(t ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/\s+/g, ' ').trim().toLowerCase();
const aSlug = (t) => normalizar(t).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const texto = (t) => String(t ?? '');
// Síntomas reales de la fase ("Sin síntomas" no cuenta)
const sintomasDe = (fase) => (Array.isArray(fase?.sintomas) ? fase.sintomas : []).filter((s) => s && normalizar(s) !== 'sin sintomas');
// Código del valor escrito, sin importar mayúsculas ni tildes ('sintomatico' → 'SINTOMATICO'); undefined si no vale
const codigoDe = (escrito, valores) => Object.keys(valores).find((k) => normalizar(valores[k]) === normalizar(escrito));

/** Columna DÍAS: "7", "7 – 14" o "AÑOS"; null si no es un valor válido */
function diasNormalizados(escrito) {
  const t = normalizar(escrito);
  if (t === 'anos' || t === 'ano') return 'AÑOS';
  const rango = t.match(/^(\d+)\s*(?:-|–|a)\s*(\d+)$/);
  if (rango) {
    const [bajo, alto] = [Number(rango[1]), Number(rango[2])].sort((a, b) => a - b);
    return bajo === alto ? String(bajo) : `${bajo} – ${alto}`;
  }
  return /^\d+$/.test(t) ? String(Number(t)) : null;
}
// En DÍAS solo se pueden escribir números, guiones o la palabra AÑOS
const soloDias = (v) => v.toUpperCase().replace(/[^0-9AÑOSN\s\-–]/g, '');

// Cada fase del formulario lleva una clave fija: la línea de tiempo la anima al entrar y al salir
let ultimaClave = 0;
const nuevaClave = () => `f${++ultimaClave}`;
const faseVacia = () => ({ clave: nuevaClave(), nombre: '', sintomas: [], duracion: '', descripcion: '' });
const sintomasEscritos = (f) => f.sintomas.map((x) => x.trim()).filter(Boolean);
const esFaseVacia = (f) => !texto(f.nombre).trim() && !sintomasEscritos(f).length && !texto(f.duracion).trim();
// El agente causal ya no se pide: se conserva tal como está (puede quedar vacío)
const formularioVacio = () => ({ nombre: '', tipo: '', agente_causal: '', vacuna: '', tratamiento: '', fases: [faseVacia()], vectores: [] });

/**
 * Vector escrito → vector de la base: por nombre científico o, si es de uno solo, por nombre
 * común (sin importar mayúsculas ni tildes). Si no existe queda como texto y se marca al guardar.
 */
function vectorEscrito(escrito, vectoresBD) {
  const n = normalizar(escrito);
  const porCientifico = vectoresBD.filter((v) => normalizar(v.nombre_cientifico) === n);
  const porComun = vectoresBD.filter((v) => normalizar(v.nombre_comun) === n);
  const v = porCientifico.length === 1 ? porCientifico[0] : porComun.length === 1 ? porComun[0] : null;
  return v
    ? { vector: v.id, nombre_cientifico: v.nombre_cientifico, nombre_comun: v.nombre_comun || '', transmision: '' }
    : { texto: escrito.trim() };
}

/** Campos que no valen → { campo: true }. Se marcan en rojo suave y no se guarda. */
function validar(form) {
  const e = {};
  if (!form.nombre.trim()) e.nombre = true;
  if (!codigoDe(form.tipo, TIPO)) e.tipo = true;
  if (!codigoDe(form.vacuna, VACUNA)) e.vacuna = true;
  if (!codigoDe(form.tratamiento, TRATAMIENTO)) e.tratamiento = true;
  const hayUtiles = form.fases.some((f) => !esFaseVacia(f));
  form.fases.forEach((f, i) => {
    if (esFaseVacia(f) && hayUtiles) return; // una fila vacía de más no se guarda
    if (!texto(f.nombre).trim()) e[`fase-${i}-nombre`] = true;
    if (!diasNormalizados(f.duracion)) e[`fase-${i}-dias`] = true;
  });
  if (!form.fases.length) e.fases = true;
  // vectores que no existen en la base
  form.vectores.forEach((v, i) => { if (!v.nombre_cientifico) e[`vector-${i}`] = true; });
  return e;
}

/**
 * ETIQUETAS (vectores y síntomas al crear o editar): se escribe, Enter la agrega como etiqueta
 * con una X pequeña; Escape borra lo escrito; borrar con el campo vacío quita la última.
 */
function Etiquetas({ etiquetas, onAgregar, onQuitar, error = () => false, cursiva = false, ariaLabel }) {
  const [escrito, setEscrito] = useState('');
  const teclas = (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      if (escrito.trim()) { onAgregar(escrito.trim()); setEscrito(''); }
    } else if (e.key === 'Escape') {
      e.preventDefault();
      setEscrito('');
    } else if (e.key === 'Backspace' && !escrito && etiquetas.length) {
      onQuitar(etiquetas.length - 1);
    }
  };
  return (
    <div className="exe-etiquetas">
      {etiquetas.map((t, i) => (
        <span key={`${t}-${i}`} className={`exe-etiqueta${cursiva ? ' is-cursiva' : ''}${error(i) ? ' is-error' : ''}`}>
          {t}
          {/* span con rol de botón: la regla global de botones de bolivia.css los pinta de blanco */}
          <span
            role="button"
            tabIndex={0}
            className="exe-etiqueta-quitar"
            title={`Quitar ${t}`}
            aria-label={`Quitar ${t}`}
            onClick={() => onQuitar(i)}
            onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onQuitar(i); } }}
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" aria-hidden="true">
              <line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" />
            </svg>
          </span>
        </span>
      ))}
      <input
        className="exe-input exe-etiqueta-input"
        value={escrito}
        aria-label={ariaLabel}
        onChange={(e) => setEscrito(e.target.value)}
        onKeyDown={teclas}
      />
    </div>
  );
}

// Tarjeta chica de arriba (como ORDEN / FAMILIA en /explorar-vectores).
// La clave del fundido va en el valor, no en la tarjeta: así su fondo WebGL no se vuelve a crear.
function TarjetaDato({ titulo, semilla, clave, children }) {
  return (
    <div className="spec-editorial-card dossier-stat-card">
      <span><SpaceGL seed={semilla} />{titulo}</span>
      <div key={clave} className="exe-valor exe-aparece">{children}</div>
    </div>
  );
}

// Tarjeta con encabezado de galaxia y contenido blanco (como ENFERMEDADES en /explorar-vectores).
// `accion`: botón cuadrado opcional pegado a la derecha del encabezado.
function TarjetaGrande({ titulo, semilla, className = '', accion = null, children }) {
  return (
    <div className={`spec-editorial-card enfermedades-card ${className}`}>
      <span><SpaceGL seed={semilla} />{titulo}{accion}</span>
      <div className="exe-lista">{children}</div>
    </div>
  );
}

// NIVEL DE RIESGO debajo del nombre: círculo con el color de la escala del mapa
function NivelRiesgo({ riesgo, cargando }) {
  const nivel = cargando ? null : riesgo?.nivel;
  const textoNivel = cargando ? '…' : nivel || 'SIN REGISTROS';
  return (
    <p className={`exe-riesgo${!cargando && !nivel ? ' is-sin-registros' : ''}`} title={nivel ? `Puntaje ${riesgo.puntaje.toFixed(2)}` : undefined}>
      <svg className="exe-riesgo-circulo" viewBox="0 0 10 10" aria-hidden="true">
        <circle cx="5" cy="5" r="4.5" fill={COLOR_RIESGO[nivel] || COLOR_RIESGO.SIN_REGISTROS} />
      </svg>
      RIESGO: {textoNivel}
    </p>
  );
}

// Botón cuadrado con ícono blanco que pasa a dorado (mismo estilo que la columna derecha)
function BotonCuadro({ titulo, onClick, className = '', children }) {
  return (
    <button type="button" className={`exe-btn-cuadro ${className}`} onClick={onClick} title={titulo} aria-label={titulo}>
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{children}</svg>
    </button>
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
  const [parametros, setParametros] = useSearchParams();
  const { canEditCreateDelete } = useAuth();
  const mapaRef = useRef(null);

  const [enfermedades, setEnfermedades] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [errorCarga, setErrorCarga] = useState(null);
  const [fase, setFase] = useState(0);              // fase elegida (línea de tiempo y síntomas)
  const [modo, setModo] = useState('ver');          // 'ver' | 'crear' | 'editar'
  const [form, setForm] = useState(formularioVacio);
  const [claveNueva, setClaveNueva] = useState(null); // fase recién agregada (entra animada)
  const [intentoGuardar, setIntentoGuardar] = useState(false);
  const [guardando, setGuardando] = useState(false);
  const [mensaje, setMensaje] = useState('');       // error del servidor (sin alert)
  const [imagenMapa, setImagenMapa] = useState(null); // copia del mapa para el PDF
  const [vectoresBD, setVectoresBD] = useState([]);   // para reconocer los vectores escritos

  const cargar = useCallback(async () => {
    try {
      const lista = await obtenerEnfermedades();
      setEnfermedades(Array.isArray(lista) ? lista : []);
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
  useEffect(() => {
    obtenerVectores().then((v) => setVectoresBD(Array.isArray(v) ? v : [])).catch(() => setVectoresBD([]));
  }, []);

  // Enfermedad actual: ?enfermedad=ID o ?enfermedad=nombre-en-minusculas (por ejemplo chagas)
  const pedida = parametros.get('enfermedad');
  const indicePedido = enfermedades.findIndex((e) => String(e.id) === pedida || aSlug(e.nombre) === pedida);
  const indice = indicePedido >= 0 ? indicePedido : 0;
  const actual = enfermedades[indice] || null;

  const irA = (nuevo) => {
    const n = enfermedades.length;
    if (!n) return;
    setMensaje('');
    setParametros({ enfermedad: aSlug(enfermedades[((nuevo % n) + n) % n].nombre) }, { replace: true });
  };

  // Al cambiar de enfermedad vuelve a quedar elegida la primera fase
  useEffect(() => { setFase(0); }, [actual?.id]);

  const enEdicion = modo !== 'ver';
  const errores = enEdicion && intentoGuardar ? validar(form) : {};

  // Fases que se muestran (en edición, las del formulario tal como se van escribiendo)
  const fases = useMemo(() => (enEdicion
    ? form.fases
    : (Array.isArray(actual?.fases) ? actual.fases : []).map((f, i) => ({ ...f, clave: `v${i}` }))), [enEdicion, form.fases, actual]);
  const faseSel = fases.length ? Math.max(0, Math.min(fase, fases.length - 1)) : -1;

  // ---- Mapa y nivel de riesgo: zonas donde están los vectores de la enfermedad ----
  const vectores = enEdicion ? form.vectores : (Array.isArray(actual?.vectores) ? actual.vectores : []);
  const claveVectores = vectores.map((v) => v?.nombre_cientifico).filter(Boolean).join('|');
  const nombresVectores = useMemo(() => (claveVectores ? claveVectores.split('|') : []), [claveVectores]);
  const mapa = useMapaEnfermedad(nombresVectores);

  // ---- ABM ----
  const entrarEdicion = (nuevoForm, nuevoModo) => {
    setForm(nuevoForm);
    setFase(0);
    setClaveNueva(null);
    setIntentoGuardar(false);
    setMensaje('');
    setModo(nuevoModo);
  };
  const abrirCrear = () => entrarEdicion(formularioVacio(), 'crear');
  const abrirEditar = () => {
    if (!actual) return;
    entrarEdicion({
      nombre: texto(actual.nombre),
      tipo: TIPO[actual.tipo] || texto(actual.tipo),
      agente_causal: texto(actual.agente_causal),
      vacuna: VACUNA[actual.vacuna] || '',
      tratamiento: TRATAMIENTO[actual.tratamiento] || '',
      // se recuerda la duración original para conservar los días aproximados si no cambia
      fases: (Array.isArray(actual.fases) && actual.fases.length ? actual.fases : [faseVacia()]).map((f) => ({
        clave: nuevaClave(),
        nombre: texto(f.nombre),
        sintomas: Array.isArray(f.sintomas) ? sintomasDe(f) : texto(f.sintomas).split(',').map((x) => x.trim()).filter(Boolean),
        duracion: texto(f.duracion),
        descripcion: texto(f.descripcion),
        dias: f.dias,
        original: texto(f.duracion),
      })),
      vectores: (actual.vectores || []).map((v) => ({ ...v })),
    }, 'editar');
  };
  const cancelar = () => { setModo('ver'); setFase(0); setIntentoGuardar(false); setMensaje(''); };

  const cambiar = (campo, valor) => setForm((f) => ({ ...f, [campo]: valor }));
  const cambiarFase = (i, campo, valor) => setForm((f) => ({ ...f, fases: f.fases.map((x, k) => (k === i ? { ...x, [campo]: valor } : x)) }));
  const cambiarFaseTiempo = (i, campo, valor) => cambiarFase(i, campo, campo === 'duracion' ? soloDias(valor) : valor);
  const agregarFase = () => {
    const nueva = faseVacia();
    setFase(form.fases.length);
    setClaveNueva(nueva.clave);
    setForm((f) => ({ ...f, fases: [...f.fases, nueva] }));
  };
  const quitarFase = (i) => {
    setForm((f) => ({ ...f, fases: f.fases.filter((_, k) => k !== i) }));
    setFase((s) => Math.max(0, s >= i ? s - 1 : s));
  };
  // Síntomas de la fase elegida (etiquetas)
  const cambiarSintomas = (cambio) => setForm((f) => ({
    ...f,
    fases: f.fases.map((x, i) => (i === faseSel ? { ...x, sintomas: cambio(x.sintomas) } : x)),
  }));
  const agregarSintoma = (t) => cambiarSintomas((l) => (l.some((x) => normalizar(x) === normalizar(t)) ? l : [...l, t]));
  const quitarSintoma = (k) => cambiarSintomas((l) => l.filter((_, j) => j !== k));
  // Vectores (etiquetas): el mapa se actualiza en vivo con los que existen en la base
  const agregarVector = (t) => setForm((f) => {
    const nuevo = vectorEscrito(t, vectoresBD);
    const clave = normalizar(nuevo.nombre_cientifico || nuevo.texto);
    if (f.vectores.some((v) => normalizar(v.nombre_cientifico || v.texto) === clave)) return f; // ya está
    return { ...f, vectores: [...f.vectores, nuevo] };
  });
  const quitarVector = (i) => setForm((f) => ({ ...f, vectores: f.vectores.filter((_, k) => k !== i) }));

  const guardar = async () => {
    const encontrados = validar(form);
    if (Object.keys(encontrados).length) {
      // se marcan en rojo suave; si el problema está en una fase, queda elegida esa fase
      setIntentoGuardar(true);
      const faseConError = Object.keys(encontrados).map((k) => k.match(/^fase-(\d+)-/)).find(Boolean);
      if (faseConError) setFase(Number(faseConError[1]));
      return;
    }
    const datos = {
      nombre: form.nombre.trim(),
      tipo: codigoDe(form.tipo, TIPO),
      agente_causal: form.agente_causal.trim(),
      vacuna: codigoDe(form.vacuna, VACUNA),
      tratamiento: codigoDe(form.tratamiento, TRATAMIENTO),
      fases: form.fases.filter((f) => !esFaseVacia(f)).map((f) => {
        const dias = diasNormalizados(f.duracion);
        return {
          nombre: f.nombre.trim(),
          duracion: dias,
          sintomas: sintomasEscritos(f),
          descripcion: texto(f.descripcion).trim(),
          // si no cambió la duración se conservan los días aproximados; si cambió, los calcula el backend
          ...(f.original !== undefined && diasNormalizados(f.original) === dias && f.dias ? { dias: f.dias } : {}),
        };
      }),
      vectores: form.vectores.filter((v) => v?.nombre_cientifico).map((v) => ({
        vector: v.vector ?? null, nombre_cientifico: v.nombre_cientifico, nombre_comun: v.nombre_comun || '', transmision: texto(v.transmision).trim(),
      })),
    };
    setGuardando(true);
    setMensaje('');
    try {
      const guardada = modo === 'crear' ? await crearEnfermedad(datos) : await actualizarEnfermedad(actual.id, datos);
      await cargar();
      setModo('ver');
      setIntentoGuardar(false);
      setParametros({ enfermedad: aSlug(guardada?.nombre || datos.nombre) }, { replace: true });
    } catch (error) {
      setMensaje(error.message || 'NO SE PUDO GUARDAR');
    } finally {
      setGuardando(false);
    }
  };

  const eliminar = async () => {
    if (!actual) return;
    if (!window.confirm(`¿Deseas eliminar "${actual.nombre}" del catálogo?`)) return;
    setMensaje('');
    try {
      await eliminarEnfermedad(actual.id);
      setParametros({}, { replace: true });
      await cargar();
    } catch (error) {
      setMensaje(error.message || 'NO SE PUDO ELIMINAR');
    }
  };

  // ---- PDF: la página tal cual (mapa como imagen, riesgo, línea de tiempo y síntomas) ----
  const generarPdf = async () => {
    let url = null;
    try {
      url = await mapaRef.current?.capturar();
      if (url) await new Promise((listo) => { const img = new Image(); img.onload = listo; img.onerror = listo; img.src = url; });
    } catch (error) {
      console.error('No se pudo copiar el mapa para el PDF:', error);
    }
    setImagenMapa(url || null);
    requestAnimationFrame(() => requestAnimationFrame(() => window.print()));
  };

  // ---- Tarjeta LÍNEA DE TIEMPO (alto fijo; en edición se escribe sobre la línea) ----
  const tarjetaTiempo = fases.length ? (
    <LineaTiempo
      key={enEdicion ? 'edicion' : actual?.id}
      fases={fases}
      seleccion={faseSel}
      onSeleccionar={setFase}
      editable={enEdicion}
      onCambiar={cambiarFaseTiempo}
      onQuitar={quitarFase}
      claveNueva={claveNueva}
      errores={errores}
    />
  ) : <div className={`exe-vacio${errores.fases ? ' is-error' : ''}`}>{enEdicion ? 'AGREGA UNA FASE CON EL +' : 'SIN FASES REGISTRADAS'}</div>;

  // ---- Tarjeta SÍNTOMAS: los de la fase elegida en la línea de tiempo ----
  const faseActual = faseSel >= 0 ? fases[faseSel] : null;
  let tarjetaSintomas;
  if (!faseActual) {
    tarjetaSintomas = <div className="exe-vacio">{enEdicion ? 'AGREGA UNA FASE PARA ESCRIBIR SUS SÍNTOMAS' : 'SIN FASES REGISTRADAS'}</div>;
  } else if (enEdicion) {
    tarjetaSintomas = (
      <div key={faseActual.clave} className="exe-aparece">
        <Etiquetas etiquetas={faseActual.sintomas} onAgregar={agregarSintoma} onQuitar={quitarSintoma} ariaLabel="Agregar síntoma (Enter)" />
      </div>
    );
  } else {
    const lista = sintomasDe(faseActual);
    tarjetaSintomas = lista.length ? (
      <ul key={`${actual?.id}-${faseSel}`} className="exe-sintomas exe-aparece">
        {lista.map((sintoma, k) => <li key={k}>{sintoma}</li>)}
      </ul>
    ) : <div key={`${actual?.id}-${faseSel}`} className="exe-vacio exe-aparece">SIN SÍNTOMAS EN ESTA FASE</div>;
  }

  const hayContenido = enEdicion || actual;
  const claveVista = enEdicion ? 'edicion' : actual?.id;
  const botonAgregarFase = enEdicion ? (
    <BotonCuadro titulo="Agregar fase" className={`exe-btn-encabezado${errores.fases ? ' is-error' : ''}`} onClick={agregarFase}>
      <line x1="12" y1="5" x2="12" y2="19" /><line x1="5" y1="12" x2="19" y2="12" />
    </BotonCuadro>
  ) : null;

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
                    <BotonCuadro titulo="Registrar nueva enfermedad (solo Administrador)" className="exe-btn-vacio" onClick={abrirCrear}>
                      <line x1="12" y1="5" x2="12" y2="19" /><line x1="5" y1="12" x2="19" y2="12" />
                    </BotonCuadro>
                  )}
                </div>
              ) : (
                <div className={`magazine-spread fade-in${enEdicion ? ' is-editando' : ''}`}>

                  {/* IZQUIERDA: MAPA DE CALOR DE LA ENFERMEDAD (el mismo componente de /bolivia) */}
                  <div className="specimen-stage-frame exe-marco-mapa">
                    <SpaceGL seed={0.82} />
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

                  {/* CENTRO: TARJETAS, NOMBRE Y RIESGO, LÍNEA DE TIEMPO Y SÍNTOMAS */}
                  <div className="editorial-dossier">
                    <div className="dossier-top-cards">
                      <TarjetaDato titulo="TIPO" semilla={0.52} clave={claveVista}>
                        {enEdicion
                          ? <input className={`exe-input exe-centrado${errores.tipo ? ' is-error' : ''}`} value={form.tipo} aria-label="Tipo: viral, parasitaria o bacteriana" onChange={(e) => cambiar('tipo', e.target.value)} />
                          : (TIPO[actual.tipo] || texto(actual.tipo).toUpperCase())}
                      </TarjetaDato>
                      <TarjetaDato titulo="VACUNA" semilla={0.67} clave={claveVista}>
                        {enEdicion
                          ? <input className={`exe-input exe-centrado${errores.vacuna ? ' is-error' : ''}`} value={form.vacuna} aria-label="Vacuna: sí, no o en desarrollo" onChange={(e) => cambiar('vacuna', e.target.value)} />
                          : (VACUNA[actual.vacuna] || '—')}
                      </TarjetaDato>
                      <TarjetaDato titulo="TRATAMIENTO" semilla={0.82} clave={claveVista}>
                        {enEdicion
                          ? <input className={`exe-input exe-centrado${errores.tratamiento ? ' is-error' : ''}`} value={form.tratamiento} aria-label="Tratamiento: sí, sintomático o no" onChange={(e) => cambiar('tratamiento', e.target.value)} />
                          : (TRATAMIENTO[actual.tratamiento] || '—')}
                      </TarjetaDato>
                    </div>

                    <div key={`t-${claveVista}`} className="editorial-header-group exe-titulo exe-aparece">
                      {enEdicion
                        ? <input className={`exe-input exe-input-nombre${errores.nombre ? ' is-error' : ''}`} value={form.nombre} placeholder="NOMBRE DE LA ENFERMEDAD" aria-label="Nombre de la enfermedad" onChange={(e) => cambiar('nombre', e.target.value)} />
                        : <h1 className="editorial-common-name">{actual.nombre}</h1>}
                      {/* Ver: el riesgo. Crear/editar: los vectores (de ellos dependen el mapa y el riesgo) */}
                      {enEdicion ? (
                        <div className="exe-vectores-edicion">
                          <span className="exe-etiquetas-titulo">VECTORES</span>
                          <Etiquetas
                            etiquetas={form.vectores.map((v) => v.nombre_cientifico || v.texto)}
                            onAgregar={agregarVector}
                            onQuitar={quitarVector}
                            error={(i) => !!errores[`vector-${i}`]}
                            cursiva
                            ariaLabel="Agregar vector: nombre científico o común (Enter)"
                          />
                        </div>
                      ) : <NivelRiesgo riesgo={mapa.riesgo} cargando={mapa.cargando} />}
                      {mensaje && <div className="exe-mensaje" role="alert">{mensaje}</div>}
                    </div>

                    <TarjetaGrande titulo="LÍNEA DE TIEMPO" semilla={0.45} className="exe-tarjeta-tiempo" accion={botonAgregarFase}>{tarjetaTiempo}</TarjetaGrande>

                    <div className="dossier-bottom-cards exe-abajo">
                      <TarjetaGrande titulo="SÍNTOMAS" semilla={0.41} className="exe-tarjeta-sintomas">{tarjetaSintomas}</TarjetaGrande>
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
