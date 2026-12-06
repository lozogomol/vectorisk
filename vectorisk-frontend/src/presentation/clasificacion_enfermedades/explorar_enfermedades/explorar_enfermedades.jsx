import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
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

// ---- Valores cortos permitidos (mismos códigos que el modelo Enfermedad) ----
const TIPO = { VIRAL: 'VIRAL', PARASITARIA: 'PARASITARIA', BACTERIANA: 'BACTERIANA' };
const VACUNA = { SI: 'SÍ', NO: 'NO', EN_DESARROLLO: 'EN DESARROLLO' };
const TRATAMIENTO = { SI: 'SÍ', SINTOMATICO: 'SINTOMÁTICO', NO: 'NO' };
const FRASE_SILENCIO = 'La enfermedad avanza sin causar molestias.';

const normalizar = (t) => String(t ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').trim().toLowerCase();
const aSlug = (t) => normalizar(t).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const texto = (t) => String(t ?? '');
// Síntomas reales de la fase ("Sin síntomas" no cuenta)
const sintomasDe = (fase) => (Array.isArray(fase?.sintomas) ? fase.sintomas : []).filter((s) => s && normalizar(s) !== 'sin sintomas');
// Código del valor escrito ('sintomatico' → 'SINTOMATICO'); undefined si no es un valor permitido
const codigoDe = (escrito, valores) => Object.keys(valores).find((k) => normalizar(valores[k]) === normalizar(escrito));
const faseVacia = () => ({ nombre: '', duracion: '', sintomas: [], descripcion: '' });
const esFaseVacia = (f) => !texto(f.nombre).trim() && !texto(f.duracion).trim() && !(f.sintomas || []).some((s) => texto(s).trim());

const FORMULARIO_VACIO = { nombre: '', tipo: '', agente_causal: '', vacuna: '', tratamiento: '', fases: [faseVacia()], vectores: [] };

/** Campos obligatorios vacíos o con un valor no permitido → { campo: true } */
function validar(form) {
  const e = {};
  if (!form.nombre.trim()) e.nombre = true;
  if (!form.agente_causal.trim()) e.agente = true;
  if (!codigoDe(form.tipo, TIPO)) e.tipo = true;
  if (!codigoDe(form.vacuna, VACUNA)) e.vacuna = true;
  if (!codigoDe(form.tratamiento, TRATAMIENTO)) e.tratamiento = true;
  const utiles = form.fases.filter((f) => !esFaseVacia(f));
  form.fases.forEach((f, i) => {
    if (esFaseVacia(f) && utiles.length) return; // una fase vacía de más simplemente no se guarda
    if (!texto(f.nombre).trim()) e[`fase-${i}-nombre`] = true;
    if (!texto(f.duracion).trim()) e[`fase-${i}-duracion`] = true;
  });
  if (!form.fases.length) e.fases = true;
  return e;
}

// ---- Campo de texto con autocompletado: sugerencias recién al escribir, flechas + Enter o mouse ----
function Autocompletar({ valor, onCambiar, onElegir, opciones, placeholder, className = '', error = false, minLetras = 1 }) {
  const ref = useRef(null);
  const [abierto, setAbierto] = useState(false);
  const [activa, setActiva] = useState(-1);
  const [pos, setPos] = useState(null);
  const escrito = normalizar(valor);

  const sugerencias = useMemo(() => {
    if (escrito.length < minLetras) return [];
    return opciones
      .filter((o) => normalizar(o).includes(escrito) && normalizar(o) !== escrito)
      .sort((a, b) => Number(normalizar(b).startsWith(escrito)) - Number(normalizar(a).startsWith(escrito)))
      .slice(0, 6);
  }, [opciones, escrito, minLetras]);
  const visible = abierto && sugerencias.length > 0;

  // La lista va en el body (las tarjetas recortan lo que sobresale) y sigue al campo
  useLayoutEffect(() => {
    if (!visible) return undefined;
    const ubicar = () => {
      const r = ref.current?.getBoundingClientRect();
      if (r) setPos({ left: r.left, top: r.bottom + 3, ancho: r.width });
    };
    ubicar();
    window.addEventListener('scroll', ubicar, true);
    window.addEventListener('resize', ubicar);
    return () => { window.removeEventListener('scroll', ubicar, true); window.removeEventListener('resize', ubicar); };
  }, [visible, valor]);

  const elegir = (o) => { (onElegir || onCambiar)(o); setAbierto(false); setActiva(-1); };
  const alTeclear = (e) => {
    if (!visible) return;
    if (e.key === 'ArrowDown') { e.preventDefault(); setActiva((a) => (a + 1) % sugerencias.length); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setActiva((a) => (a <= 0 ? sugerencias.length - 1 : a - 1)); }
    else if (e.key === 'Enter' && activa >= 0 && activa < sugerencias.length) { e.preventDefault(); elegir(sugerencias[activa]); }
    else if (e.key === 'Escape') setAbierto(false);
  };

  return (
    <>
      <input
        ref={ref}
        className={`exe-input ${className}${error ? ' is-error' : ''}`}
        value={valor}
        placeholder={placeholder}
        aria-label={placeholder}
        role="combobox"
        aria-autocomplete="list"
        aria-expanded={visible}
        autoComplete="off"
        onChange={(e) => { onCambiar(e.target.value); setAbierto(true); setActiva(-1); }}
        onFocus={() => setAbierto(true)}
        onBlur={() => setAbierto(false)}
        onKeyDown={alTeclear}
      />
      {visible && pos && createPortal(
        <ul className="exe-sugerencias" role="listbox" style={{ left: pos.left, top: pos.top, minWidth: Math.max(pos.ancho, 150) }}>
          {sugerencias.map((o, i) => (
            <li
              key={o}
              role="option"
              aria-selected={i === activa}
              className={i === activa ? 'is-activa' : ''}
              onMouseDown={(e) => { e.preventDefault(); elegir(o); }}
              onMouseEnter={() => setActiva(i)}
            >
              {o}
            </li>
          ))}
        </ul>,
        document.body,
      )}
    </>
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
  const activar = (e) => { e.stopPropagation(); onClick(); };
  return (
    <span
      role="button"
      tabIndex={0}
      title={titulo}
      aria-label={titulo}
      className={`exe-accion ${className}`}
      onClick={activar}
      onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); activar(e); } }}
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
  const [intentoGuardar, setIntentoGuardar] = useState(false);
  const [nuevoVector, setNuevoVector] = useState('');
  const [guardando, setGuardando] = useState(false);
  const [mensaje, setMensaje] = useState('');       // error del servidor (sin alert)
  const [imagenMapa, setImagenMapa] = useState(null); // copia del mapa para el PDF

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
  // Vectores de la base: para sugerirlos al crear o editar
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

  // Lo que se muestra: la enfermedad actual o, al crear/editar, lo que se va escribiendo
  const enEdicion = modo !== 'ver';
  const mostrada = enEdicion ? form : actual;
  const fases = Array.isArray(mostrada?.fases) ? mostrada.fases : [];
  const faseSel = fases.length ? Math.max(0, Math.min(fase, fases.length - 1)) : -1;
  const faseActual = faseSel >= 0 ? fases[faseSel] : null;
  const vectoresMostrados = (Array.isArray(mostrada?.vectores) ? mostrada.vectores : []).filter((v) => v?.nombre_cientifico);
  const errores = enEdicion && intentoGuardar ? validar(form) : {};

  // ---- Mapa: calor solo alrededor de las zonas donde están sus vectores ----
  const claveVectores = vectoresMostrados.map((v) => v.nombre_cientifico).join('|');
  const nombresVectores = useMemo(() => (claveVectores ? claveVectores.split('|') : []), [claveVectores]);
  const mapa = useMapaEnfermedad(nombresVectores);

  // ---- Sugerencias para el autocompletado ----
  const sugerenciasSintomas = useMemo(() => {
    const vistos = new Map();
    enfermedades.forEach((e) => (e.fases || []).forEach((f) => sintomasDe(f).forEach((s) => {
      if (!vistos.has(normalizar(s))) vistos.set(normalizar(s), texto(s).toUpperCase());
    })));
    return [...vistos.values()];
  }, [enfermedades]);
  const etiquetaVector = (v) => `${texto(v.nombre_comun || v.nombre_cientifico).toUpperCase()} · ${texto(v.nombre_cientifico)}`;
  const vectoresDisponibles = vectoresBD.filter((v) => v?.nombre_cientifico
    && !form.vectores.some((x) => normalizar(x.nombre_cientifico) === normalizar(v.nombre_cientifico)));

  // ---- ABM ----
  const entrarEdicion = (nuevoForm, nuevoModo) => {
    setForm(nuevoForm);
    setFase(0);
    setIntentoGuardar(false);
    setNuevoVector('');
    setMensaje('');
    setModo(nuevoModo);
  };
  const abrirCrear = () => entrarEdicion({ ...FORMULARIO_VACIO, fases: [faseVacia()] }, 'crear');
  const abrirEditar = () => {
    if (!actual) return;
    const fasesActuales = Array.isArray(actual.fases) && actual.fases.length ? actual.fases : [faseVacia()];
    entrarEdicion({
      nombre: texto(actual.nombre),
      tipo: TIPO[actual.tipo] || texto(actual.tipo),
      agente_causal: texto(actual.agente_causal),
      vacuna: VACUNA[actual.vacuna] || '',
      tratamiento: TRATAMIENTO[actual.tratamiento] || '',
      // se recuerda la duración original para conservar los días si no cambia
      fases: fasesActuales.map((f) => ({
        ...f, nombre: texto(f.nombre), duracion: texto(f.duracion), descripcion: texto(f.descripcion), sintomas: sintomasDe(f).map(texto), original: texto(f.duracion),
      })),
      vectores: (actual.vectores || []).map((v) => ({ ...v })),
    }, 'editar');
  };
  const cancelar = () => { setModo('ver'); setFase(0); setIntentoGuardar(false); setMensaje(''); };

  const cambiar = (campo, valor) => setForm((f) => ({ ...f, [campo]: valor }));
  const cambiarFase = (i, campo, valor) => setForm((f) => ({ ...f, fases: f.fases.map((x, k) => (k === i ? { ...x, [campo]: valor } : x)) }));
  const agregarFase = () => {
    setFase(form.fases.length);
    setForm((f) => ({ ...f, fases: [...f.fases, faseVacia()] }));
  };
  const quitarFase = (i) => {
    setForm((f) => ({ ...f, fases: f.fases.filter((_, k) => k !== i) }));
    setFase((s) => Math.max(0, s >= i ? s - 1 : s));
  };
  const cambiarSintoma = (k, valor) => {
    if (faseSel < 0) return;
    const lista = [...(form.fases[faseSel]?.sintomas || [])];
    lista[k] = valor;
    cambiarFase(faseSel, 'sintomas', lista);
  };
  const quitarSintoma = (k) => {
    if (faseSel < 0) return;
    cambiarFase(faseSel, 'sintomas', (form.fases[faseSel]?.sintomas || []).filter((_, j) => j !== k));
  };
  const agregarVector = (etiqueta) => {
    const v = vectoresDisponibles.find((x) => etiquetaVector(x) === etiqueta);
    setNuevoVector('');
    if (!v) return;
    cambiar('vectores', [...form.vectores, { vector: v.id, nombre_cientifico: v.nombre_cientifico, nombre_comun: v.nombre_comun || '', transmision: '' }]);
  };
  const quitarVector = (i) => cambiar('vectores', form.vectores.filter((_, k) => k !== i));

  const guardar = async () => {
    const encontrados = validar(form);
    if (Object.keys(encontrados).length) {
      // se marcan en rojo suave; si el problema está en una fase, se abre esa fase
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
      fases: form.fases.filter((f) => !esFaseVacia(f)).map((f) => ({
        nombre: f.nombre.trim(),
        duracion: f.duracion.trim(),
        sintomas: (f.sintomas || []).map((s) => texto(s).trim()).filter(Boolean),
        descripcion: texto(f.descripcion).trim(),
        // si no cambió la duración se conservan los días; si cambió, el backend los calcula del texto
        ...(f.original !== undefined && f.original === f.duracion && f.dias ? { dias: f.dias } : {}),
      })),
      vectores: form.vectores.map((v) => ({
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

  // ---- PDF: la página tal cual (mapa como imagen, línea de tiempo, síntomas y vectores) ----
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

  const irAFicha = (v) => { if (v.vector) navigate(`/explorar-vectores?vector=${encodeURIComponent(v.vector)}`); };

  // ---- Tarjeta LÍNEA DE TIEMPO ----
  const tarjetaTiempo = enEdicion ? (
    <div className="exe-fases-edicion" role="group" aria-label="Fases de la enfermedad">
      {form.fases.map((f, i) => {
        const conError = errores[`fase-${i}-nombre`] || errores[`fase-${i}-duracion`];
        return (
          <div
            key={i}
            role="button"
            tabIndex={0}
            aria-pressed={i === faseSel}
            className={`exe-fase-ed${i === faseSel ? ' is-seleccionada' : ''}${conError ? ' is-error' : ''}`}
            onClick={() => setFase(i)}
            onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setFase(i); } }}
          >
            <span className="exe-fase-ed-linea"><svg className="exe-fase-ed-circulo" viewBox="0 0 14 14" aria-hidden="true"><circle cx="7" cy="7" r="5.5" /></svg></span>
            <span className="exe-fase-ed-nombre">{f.nombre.trim() || 'NUEVA FASE'}</span>
            <span className="exe-fase-ed-duracion">{f.duracion.trim() || 'DURACIÓN'}</span>
            <Accion titulo="Quitar fase" className="exe-quitar exe-fase-ed-quitar" onClick={() => quitarFase(i)}>×</Accion>
          </div>
        );
      })}
      <Accion titulo="Agregar fase" className={`exe-mas${errores.fases ? ' is-error' : ''}`} onClick={agregarFase}>+</Accion>
    </div>
  ) : fases.length ? (
    <LineaTiempo key={actual?.id} fases={fases} seleccion={faseSel} onSeleccionar={setFase} />
  ) : <div className="exe-vacio">SIN FASES REGISTRADAS</div>;

  // ---- Tarjeta SÍNTOMAS (en edición: nombre, duración y síntomas de la fase elegida) ----
  const sintomasVer = sintomasDe(faseActual);
  let tarjetaSintomas;
  if (enEdicion) {
    const lista = faseActual?.sintomas || [];
    tarjetaSintomas = faseActual ? (
      <div className="exe-filas exe-edicion">
        <input className={`exe-input${errores[`fase-${faseSel}-nombre`] ? ' is-error' : ''}`} value={faseActual.nombre} placeholder="NOMBRE DE LA FASE" aria-label="Nombre de la fase" onChange={(e) => cambiarFase(faseSel, 'nombre', e.target.value)} />
        <input className={`exe-input${errores[`fase-${faseSel}-duracion`] ? ' is-error' : ''}`} value={faseActual.duracion} placeholder="DURACIÓN (POR EJEMPLO: 7–14 DÍAS)" aria-label="Duración de la fase" onChange={(e) => cambiarFase(faseSel, 'duracion', e.target.value)} />
        {[...lista, ''].map((s, k) => (
          <div key={k} className="exe-fila-edicion">
            <Autocompletar
              valor={texto(s)}
              onCambiar={(v) => cambiarSintoma(k, v)}
              opciones={sugerenciasSintomas}
              placeholder={k === lista.length ? 'AGREGAR SÍNTOMA' : 'SÍNTOMA'}
            />
            {k < lista.length && <Accion titulo="Quitar síntoma" className="exe-quitar" onClick={() => quitarSintoma(k)}>×</Accion>}
          </div>
        ))}
        {!sintomasDe(faseActual).length && (
          <input className="exe-input exe-input-frase" value={faseActual.descripcion || ''} placeholder="Frase del periodo silencioso (opcional)" aria-label="Frase del periodo silencioso" onChange={(e) => cambiarFase(faseSel, 'descripcion', e.target.value)} />
        )}
      </div>
    ) : <div className="exe-vacio">AGREGA UNA FASE CON EL +</div>;
  } else if (sintomasVer.length) {
    tarjetaSintomas = (
      <div key={`${actual?.id}-${faseSel}`} className="exe-filas exe-aparece">
        {sintomasVer.map((s, k) => <div key={k} className="exe-fila"><span>{s}</span></div>)}
      </div>
    );
  } else if (faseActual) {
    tarjetaSintomas = (
      <div key={`${actual?.id}-${faseSel}`} className="exe-filas exe-aparece">
        <div className="exe-fila exe-silencio"><span>PERIODO SILENCIOSO</span></div>
        <p className="exe-detalle-texto">{faseActual.descripcion || FRASE_SILENCIO}</p>
      </div>
    );
  } else {
    tarjetaSintomas = <div className="exe-vacio">SIN FASES REGISTRADAS</div>;
  }

  // ---- Tarjeta VECTORES: nombre común a la izquierda y científico en cursiva a la derecha ----
  const tarjetaVectores = enEdicion ? (
    <div className="exe-filas exe-edicion">
      {form.vectores.map((v, i) => (
        <div key={`${v.nombre_cientifico}-${i}`} className="exe-fila">
          <span>{v.nombre_comun || v.nombre_cientifico}</span>
          <span className="exe-fila-derecha"><em>{v.nombre_cientifico}</em><Accion titulo="Quitar vector" className="exe-quitar" onClick={() => quitarVector(i)}>×</Accion></span>
        </div>
      ))}
      <Autocompletar
        valor={nuevoVector}
        onCambiar={setNuevoVector}
        onElegir={agregarVector}
        opciones={vectoresDisponibles.map(etiquetaVector)}
        placeholder={vectoresDisponibles.length ? 'AGREGAR VECTOR' : 'NO HAY MÁS VECTORES EN LA BASE'}
      />
    </div>
  ) : vectoresMostrados.length ? (
    <div key={actual?.id} className="exe-filas exe-aparece">
      {vectoresMostrados.map((v, i) => (
        // div con rol de botón: la regla global de botones de bolivia.css los pinta de blanco
        <div
          key={`${v.nombre_cientifico}-${i}`}
          role="button"
          tabIndex={v.vector ? 0 : -1}
          aria-disabled={!v.vector}
          className={`exe-fila exe-vector${v.vector ? '' : ' is-sin-ficha'}`}
          onClick={() => irAFicha(v)}
          onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); irAFicha(v); } }}
          title={v.vector ? `Ver ficha de ${v.nombre_comun || v.nombre_cientifico}` : 'Ficha no disponible'}
        >
          <span>{v.nombre_comun || v.nombre_cientifico}</span>
          <em>{v.nombre_cientifico}</em>
        </div>
      ))}
    </div>
  ) : <div className="exe-vacio">NINGÚN VECTOR REGISTRADO</div>;

  const hayContenido = enEdicion || actual;
  const claveVista = enEdicion ? 'edicion' : actual?.id;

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
                    <div className="dossier-top-cards">
                      <TarjetaDato titulo="TIPO" semilla={0.52} clave={claveVista}>
                        {enEdicion
                          ? <Autocompletar valor={form.tipo} onCambiar={(v) => cambiar('tipo', v)} opciones={Object.values(TIPO)} placeholder="TIPO" className="exe-centrado" error={errores.tipo} />
                          : (TIPO[actual.tipo] || texto(actual.tipo).toUpperCase())}
                      </TarjetaDato>
                      <TarjetaDato titulo="VACUNA" semilla={0.67} clave={claveVista}>
                        {enEdicion
                          ? <Autocompletar valor={form.vacuna} onCambiar={(v) => cambiar('vacuna', v)} opciones={Object.values(VACUNA)} placeholder="VACUNA" className="exe-centrado" error={errores.vacuna} />
                          : (VACUNA[actual.vacuna] || '—')}
                      </TarjetaDato>
                      <TarjetaDato titulo="TRATAMIENTO" semilla={0.82} clave={claveVista}>
                        {enEdicion
                          ? <Autocompletar valor={form.tratamiento} onCambiar={(v) => cambiar('tratamiento', v)} opciones={Object.values(TRATAMIENTO)} placeholder="TRATAMIENTO" className="exe-centrado" error={errores.tratamiento} />
                          : (TRATAMIENTO[actual.tratamiento] || '—')}
                      </TarjetaDato>
                    </div>

                    <div key={`t-${claveVista}`} className="editorial-header-group exe-titulo exe-aparece">
                      {enEdicion ? (
                        <>
                          <input className={`exe-input exe-input-nombre${errores.nombre ? ' is-error' : ''}`} value={form.nombre} placeholder="NOMBRE DE LA ENFERMEDAD" aria-label="Nombre de la enfermedad" onChange={(e) => cambiar('nombre', e.target.value)} />
                          <input className={`exe-input exe-input-agente${errores.agente ? ' is-error' : ''}`} value={form.agente_causal} placeholder="Nombre científico del agente" aria-label="Agente causal" onChange={(e) => cambiar('agente_causal', e.target.value)} />
                        </>
                      ) : (
                        <>
                          <h1 className="editorial-common-name">{actual.nombre}</h1>
                          <h2 className="editorial-scientific-name">{actual.agente_causal}</h2>
                        </>
                      )}
                      {mensaje && <div className="exe-mensaje" role="alert">{mensaje}</div>}
                    </div>

                    <TarjetaGrande titulo="LÍNEA DE TIEMPO" semilla={0.45} className="exe-tarjeta-tiempo">{tarjetaTiempo}</TarjetaGrande>

                    <div className="dossier-bottom-cards">
                      <TarjetaGrande titulo={enEdicion ? 'FASE Y SÍNTOMAS' : 'SÍNTOMAS'} semilla={0.41}>{tarjetaSintomas}</TarjetaGrande>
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
