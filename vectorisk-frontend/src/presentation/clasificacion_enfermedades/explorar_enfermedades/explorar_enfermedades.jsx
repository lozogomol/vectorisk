import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';

import SharedDashboardBar from '../../../shared/SharedDashboardBar';
import SpaceGL from '../../welcome/fondo/SpaceGL';
import Spinner from '../../../shared/Spinner';
import { useAuth } from '../../../contexts/AuthContext';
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
const RIESGO = { BAJO: 'BAJO', MEDIO: 'MEDIO', ALTO: 'ALTO', MUY_ALTO: 'MUY ALTO' };

// ---- Estilos copiados tal cual del ABM de /explorar-vectores (explorar_vectores.jsx) ----
const CALIBRI = 'Calibri, sans-serif';
// Nombre común ("VINCHUCA"): grande y subrayado
const ESTILO_NOMBRE = { fontSize: '28px', height: '28px', lineHeight: '28px', fontWeight: 400, textTransform: 'uppercase', color: 'var(--titulo-sobre-blanco)', textDecoration: 'underline', textUnderlineOffset: '1px', textDecorationThickness: '1.5px', borderBottom: 'none', paddingBottom: 0, display: 'inline-block', margin: '0 auto', textAlign: 'center' };
// Nombre científico ("Triatoma infestans"): cursiva
const ESTILO_CIENTIFICO = { fontSize: '16px', height: '16px', lineHeight: '16px', fontWeight: 400, fontStyle: 'italic', color: 'var(--azul-noche)', margin: 0, textAlign: 'center', width: '100%' };
// Grupo del nombre
const ESTILO_GRUPO_NOMBRE = { margin: 0, padding: 0, textAlign: 'center', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: '4px', width: '100%' };
// Valor de las tarjetas de arriba ("HEMIPTERA")
const ESTILO_VALOR = { fontSize: '14px', height: '14px', lineHeight: '14px', width: '100%', textAlign: 'center', color: 'var(--azul-noche)', fontWeight: 400, display: 'block', textTransform: 'uppercase', fontFamily: CALIBRI };
// Campos con línea punteada (crear/editar)
const CAMPO = { border: 'none', borderBottom: '2px dotted var(--azul-noche)', background: 'transparent', fontFamily: CALIBRI, color: 'var(--texto-escrito)', fontWeight: 400, padding: 0, margin: 0, boxSizing: 'content-box', outline: 'none' };
const ESTILO_CAMPO_VALOR = { ...CAMPO, fontSize: '14px', height: '14px', lineHeight: '14px', textAlign: 'center', width: '100%', textTransform: 'uppercase' };
const ESTILO_CAMPO_NOMBRE = { ...CAMPO, fontSize: '28px', height: '28px', lineHeight: '28px', textTransform: 'uppercase', textAlign: 'center', width: '70%', margin: '0 auto' };
const ESTILO_CAMPO_CIENTIFICO = { ...CAMPO, fontSize: '16px', height: '16px', lineHeight: '16px', fontStyle: 'italic', textAlign: 'center', width: '55%', margin: '0 auto' };
// Contenido de las tarjetas de abajo ("CHAGAS" en la tarjeta ENFERMEDADES)
const ESTILO_LISTA = { marginTop: '0px', fontSize: '14px', display: 'flex', flexDirection: 'column', gap: '4px', width: '100%', flex: 1 };
const ESTILO_FILA = { display: 'flex', justifyContent: 'center', alignItems: 'center', fontSize: '14px', color: 'var(--azul-noche)', fontWeight: 400, lineHeight: 1, width: '100%', textTransform: 'uppercase', fontFamily: CALIBRI, textAlign: 'center' };
const ESTILO_VACIO = { opacity: 0.7, textAlign: 'center', fontSize: '14px', color: 'var(--azul-noche)', fontWeight: 400, textTransform: 'uppercase', fontFamily: CALIBRI, flex: 1 };
const ESTILO_CAMPO_FILA = { ...CAMPO, fontSize: '14px', height: '14px', lineHeight: '14px', textTransform: 'uppercase', textAlign: 'center', width: '100%' };
// Campo que no vale al guardar: la línea en rojo suave
const conError = (estilo, error) => (error ? { ...estilo, borderBottom: '2px solid var(--rojo-suave)' } : estilo);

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
// El agente causal no se pide (se conserva en la base y puede quedar vacío). Los vectores se
// editan desde el ABM de vectores (tarjeta ENFERMEDADES): aquí no se tocan.
const formularioVacio = () => ({ nombre: '', tipo: '', vacuna: '', tratamiento: '', nivel_riesgo: '', fases: [faseVacia()] });

/** Campos que no valen → { campo: true }. Se marcan en rojo suave y no se guarda. */
function validar(form) {
  const e = {};
  if (!form.nombre.trim()) e.nombre = true;
  if (!codigoDe(form.tipo, TIPO)) e.tipo = true;
  if (!codigoDe(form.vacuna, VACUNA)) e.vacuna = true;
  if (!codigoDe(form.tratamiento, TRATAMIENTO)) e.tratamiento = true;
  if (!codigoDe(form.nivel_riesgo, RIESGO)) e.riesgo = true;
  const hayUtiles = form.fases.some((f) => !esFaseVacia(f));
  form.fases.forEach((f, i) => {
    if (esFaseVacia(f) && hayUtiles) return; // una fila vacía de más no se guarda
    if (!texto(f.nombre).trim()) e[`fase-${i}-nombre`] = true;
    if (!diasNormalizados(f.duracion)) e[`fase-${i}-dias`] = true;
  });
  if (!form.fases.length) e.fases = true;
  return e;
}

// Tarjeta chica de arriba (como ORDEN / FAMILIA en /explorar-vectores).
// La clave del fundido va en el valor, no en la tarjeta: así su fondo WebGL no se vuelve a crear.
function TarjetaDato({ titulo, semilla, children }) {
  return (
    <div className="spec-editorial-card dossier-stat-card">
      <span><SpaceGL seed={semilla} />{titulo}</span>
      {children}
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

// Botón cuadrado con ícono blanco que pasa a dorado (mismo estilo que la columna derecha)
function BotonCuadro({ titulo, onClick, className = '', disabled = false, children }) {
  return (
    <button type="button" className={`exe-btn-cuadro ${className}`} onClick={onClick} disabled={disabled} title={titulo} aria-label={titulo}>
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
  const [claveSaliendo, setClaveSaliendo] = useState(null); // fase que se está quitando (sale animada)
  const temporizador = useRef(null);
  const enfocarSintoma = useRef(null); // línea de síntoma que debe recibir el cursor tras dibujarse
  const [intentoGuardar, setIntentoGuardar] = useState(false);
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
  useEffect(() => () => clearTimeout(temporizador.current), []);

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

  // ---- Mapa: zonas donde están los vectores que ya tiene la enfermedad (al crear, ninguno) ----
  const vectores = modo === 'crear' ? [] : (Array.isArray(actual?.vectores) ? actual.vectores : []);
  const claveVectores = vectores.map((v) => v?.nombre_cientifico).filter(Boolean).join('|');
  const nombresVectores = useMemo(() => (claveVectores ? claveVectores.split('|') : []), [claveVectores]);
  const mapa = useMapaEnfermedad(nombresVectores);

  // ---- ABM ----
  const entrarEdicion = (nuevoForm, nuevoModo) => {
    setForm(nuevoForm);
    setFase(0);
    setClaveNueva(null);
    setClaveSaliendo(null);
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
      vacuna: VACUNA[actual.vacuna] || '',
      tratamiento: TRATAMIENTO[actual.tratamiento] || '',
      nivel_riesgo: RIESGO[actual.nivel_riesgo] || '',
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
  // X del encabezado: quita la fase elegida (se encoge con una animación y luego se borra)
  const quitarSeleccionada = () => {
    if (faseSel < 0 || claveSaliendo) return;
    const i = faseSel;
    setClaveSaliendo(form.fases[i].clave);
    temporizador.current = setTimeout(() => { quitarFase(i); setClaveSaliendo(null); }, 280);
  };
  // Síntomas de la fase elegida: una línea por síntoma
  const cambiarSintomas = (cambio) => setForm((f) => ({
    ...f,
    fases: f.fases.map((x, i) => (i === faseSel ? { ...x, sintomas: cambio(x.sintomas.length ? x.sintomas : ['']) } : x)),
  }));
  const teclaSintoma = (e, k) => {
    if (e.key === 'Enter') {
      // Enter: línea nueva debajo y el cursor baja ahí
      e.preventDefault();
      cambiarSintomas((l) => [...l.slice(0, k + 1), '', ...l.slice(k + 1)]);
      enfocarSintoma.current = k + 1;
    } else if (e.key === 'Backspace' && !e.currentTarget.value && k > 0) {
      // Retroceso en una línea vacía: se borra y el cursor sube a la anterior
      e.preventDefault();
      cambiarSintomas((l) => l.filter((_, j) => j !== k));
      enfocarSintoma.current = k - 1;
    }
  };
  useEffect(() => {
    if (enfocarSintoma.current == null) return;
    const campo = document.querySelector(`[data-sintoma="${enfocarSintoma.current}"]`);
    enfocarSintoma.current = null;
    if (campo) { campo.focus(); campo.setSelectionRange(campo.value.length, campo.value.length); }
  });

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
      vacuna: codigoDe(form.vacuna, VACUNA),
      tratamiento: codigoDe(form.tratamiento, TRATAMIENTO),
      nivel_riesgo: codigoDe(form.nivel_riesgo, RIESGO),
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
      claveNueva={claveNueva}
      claveSaliendo={claveSaliendo}
      errores={errores}
    />
  ) : <div className={`exe-vacio${errores.fases ? ' is-error' : ''}`}>{enEdicion ? 'AGREGA UNA FASE CON EL +' : 'SIN FASES REGISTRADAS'}</div>;

  // ---- Tarjeta SÍNTOMAS: los de la fase elegida en la línea de tiempo ----
  const faseActual = faseSel >= 0 ? fases[faseSel] : null;
  let tarjetaSintomas;
  if (!faseActual) {
    tarjetaSintomas = <div style={ESTILO_VACIO}>{enEdicion ? 'AGREGA UNA FASE PARA ESCRIBIR SUS SÍNTOMAS' : 'SIN FASES REGISTRADAS'}</div>;
  } else if (enEdicion) {
    const lineas = faseActual.sintomas.length ? faseActual.sintomas : [''];
    tarjetaSintomas = (
      <div key={faseActual.clave} style={ESTILO_LISTA}>
        {lineas.map((sintoma, k) => (
          <input
            key={k}
            type="text"
            data-sintoma={k}
            value={sintoma}
            placeholder={k === 0 ? 'SÍNTOMA' : ''}
            aria-label={`Síntoma ${k + 1} (Enter: siguiente)`}
            style={ESTILO_CAMPO_FILA}
            onChange={(e) => { const v = e.target.value; cambiarSintomas((l) => l.map((x, j) => (j === k ? v : x))); }}
            onKeyDown={(e) => teclaSintoma(e, k)}
          />
        ))}
      </div>
    );
  } else {
    const lista = sintomasDe(faseActual);
    tarjetaSintomas = lista.length ? (
      <div key={`${actual?.id}-${faseSel}`} className="exe-aparece" style={ESTILO_LISTA}>
        {lista.map((sintoma, k) => <div key={k} style={ESTILO_FILA}>{sintoma}</div>)}
      </div>
    ) : <div key={`${actual?.id}-${faseSel}`} className="exe-aparece" style={ESTILO_VACIO}>SIN SÍNTOMAS EN ESTA FASE</div>;
  }

  const hayContenido = enEdicion || actual;
  const claveVista = enEdicion ? 'edicion' : actual?.id;
  // X (quitar la fase elegida) y + (agregar fase), juntos a la derecha del encabezado
  const botonesFase = enEdicion ? (
    <span className="exe-botones-encabezado">
      <BotonCuadro titulo="Quitar la fase seleccionada" className="exe-btn-encabezado" onClick={quitarSeleccionada} disabled={faseSel < 0}>
        <line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" />
      </BotonCuadro>
      <BotonCuadro titulo="Agregar fase" className={`exe-btn-encabezado${errores.fases ? ' is-error' : ''}`} onClick={agregarFase}>
        <line x1="12" y1="5" x2="12" y2="19" /><line x1="5" y1="12" x2="19" y2="12" />
      </BotonCuadro>
    </span>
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
                    <div className="specimen-image-container exe-mapa" data-departamentos={mapa.departamentos.join(', ')}>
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
                      <TarjetaDato titulo="TIPO" semilla={0.52}>
                        {enEdicion
                          ? <input type="text" value={form.tipo} placeholder="" aria-label="Tipo: viral, parasitaria o bacteriana" style={conError(ESTILO_CAMPO_VALOR, errores.tipo)} onChange={(e) => cambiar('tipo', e.target.value)} />
                          : <strong key={claveVista} className="exe-aparece" style={ESTILO_VALOR}>{(TIPO[actual.tipo] || texto(actual.tipo).toUpperCase())}</strong>}
                      </TarjetaDato>
                      <TarjetaDato titulo="VACUNA" semilla={0.67}>
                        {enEdicion
                          ? <input type="text" value={form.vacuna} placeholder="" aria-label="Vacuna: sí, no o en desarrollo" style={conError(ESTILO_CAMPO_VALOR, errores.vacuna)} onChange={(e) => cambiar('vacuna', e.target.value)} />
                          : <strong key={claveVista} className="exe-aparece" style={ESTILO_VALOR}>{(VACUNA[actual.vacuna] || '—')}</strong>}
                      </TarjetaDato>
                      <TarjetaDato titulo="TRATAMIENTO" semilla={0.82}>
                        {enEdicion
                          ? <input type="text" value={form.tratamiento} placeholder="" aria-label="Tratamiento: sí, sintomático o no" style={conError(ESTILO_CAMPO_VALOR, errores.tratamiento)} onChange={(e) => cambiar('tratamiento', e.target.value)} />
                          : <strong key={claveVista} className="exe-aparece" style={ESTILO_VALOR}>{(TRATAMIENTO[actual.tratamiento] || '—')}</strong>}
                      </TarjetaDato>
                    </div>

                    <div key={`t-${claveVista}`} className="editorial-header-group exe-titulo exe-aparece" style={ESTILO_GRUPO_NOMBRE}>
                      {enEdicion ? (
                        <>
                          <input type="text" value={form.nombre} placeholder="NOMBRE DE LA ENFERMEDAD" aria-label="Nombre de la enfermedad" style={conError(ESTILO_CAMPO_NOMBRE, errores.nombre)} onChange={(e) => cambiar('nombre', e.target.value)} />
                          <input type="text" value={form.nivel_riesgo} placeholder="RIESGO" aria-label="Riesgo: bajo, medio, alto o muy alto" style={conError(ESTILO_CAMPO_CIENTIFICO, errores.riesgo)} onChange={(e) => cambiar('nivel_riesgo', e.target.value)} />
                        </>
                      ) : (
                        <>
                          <h1 className="editorial-common-name" style={ESTILO_NOMBRE}>{actual.nombre}</h1>
                          <h2 className="editorial-scientific-name" style={ESTILO_CIENTIFICO}>RIESGO: {RIESGO[actual.nivel_riesgo] || 'SIN DEFINIR'}</h2>
                        </>
                      )}
                      {mensaje && <div className="exe-mensaje" role="alert">{mensaje}</div>}
                    </div>

                    <TarjetaGrande titulo="LÍNEA DE TIEMPO" semilla={0.45} className="exe-tarjeta-tiempo" accion={botonesFase}>{tarjetaTiempo}</TarjetaGrande>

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
