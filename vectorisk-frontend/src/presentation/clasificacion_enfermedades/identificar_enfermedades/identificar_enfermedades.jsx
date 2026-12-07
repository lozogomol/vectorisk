import { Component, Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AnimatePresence, MotionConfig, motion } from 'framer-motion';
import { Eye, Undo2 } from 'lucide-react';

import SharedDashboardBar from '../../../shared/SharedDashboardBar';
import SpaceGL from '../../welcome/fondo/SpaceGL';
import Escoba from '../../../shared/icons/Escoba';
import PodioDonas from '../../../shared/Dona';
import { ESFERA } from '../../welcome/fondo/colores';
import { obtenerEnfermedades } from '../explorar_enfermedades/enfermedadesService';
import { NO, NO_SE, PREGUNTAS, SI, UMBRAL_CONFIANZA } from './motor';
import EsferaCSS from './EsferaCSS';
import colorConfianza from './colorConfianza';
import '../../dashboard/Dashboard.css';
import './identificar_enfermedades.css';

// La esfera 3D (three.js) solo se descarga si se va a usar
const EsferaGL = lazy(() => import('./EsferaGL'));

const PENSAR_MS = 600;     // pulso de la esfera entre preguntas
const REVELAR_MS = 1300;   // explosión antes de mostrar el resultado (la esfera termina de armarse después)
const RIESGO = { BAJO: 'BAJO', MEDIO: 'MEDIO', ALTO: 'ALTO', MUY_ALTO: 'MUY ALTO' };
const TEXTO_RESPUESTA = { [SI]: 'SÍ', [NO]: 'NO', [NO_SE]: 'NO SÉ' };
const CELULAR = '(max-width: 899px)';

// Enfermedades que el modelo puede predecir → nombres en español (si no están en la base de datos)
const NOMBRES = { Chikungunya: 'Chikungunya', Dengue: 'Dengue', Malaria: 'Malaria', Yellow_Fever: 'Fiebre amarilla', Zika: 'Zika' };
const CLASES = Object.keys(NOMBRES);
const normalizar = (t) => (t || '').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/_/g, ' ').trim().toLowerCase();
const esperar = (ms) => new Promise((r) => { setTimeout(r, ms); });

// ¿Se puede usar la esfera 3D? (WebGL disponible y sin "reducir movimiento")
function puedeUsar3D() {
  if (typeof window === 'undefined') return false;
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return false;
  try {
    const c = document.createElement('canvas');
    const gl = c.getContext('webgl2') || c.getContext('webgl');
    gl?.getExtension('WEBGL_lose_context')?.loseContext();
    return Boolean(gl);
  } catch {
    return false;
  }
}

function useMedia(consulta) {
  const [coincide, setCoincide] = useState(() => typeof window !== 'undefined' && window.matchMedia(consulta).matches);
  useEffect(() => {
    const m = window.matchMedia(consulta);
    const cambiar = () => setCoincide(m.matches);
    m.addEventListener('change', cambiar);
    return () => m.removeEventListener('change', cambiar);
  }, [consulta]);
  return coincide;
}

// Si la escena 3D falla (shader, contexto), queda la esfera CSS en su lugar
class Respaldo3D extends Component {
  constructor(props) { super(props); this.state = { fallo: false }; }
  static getDerivedStateFromError() { return { fallo: true }; }
  componentDidCatch(e) { console.warn('Esfera 3D no disponible, se usa la de CSS:', e?.message); this.props.alFallar?.(); }
  render() { return this.state.fallo ? null : this.props.children; }
}

// Motor en un Web Worker: devuelve una promesa por pedido
function useMotor() {
  const worker = useRef(null);
  const pendientes = useRef(new Map());
  const siguienteId = useRef(0);
  useEffect(() => {
    const espera = pendientes.current;
    const w = new Worker(new URL('./motor.worker.js', import.meta.url), { type: 'module' });
    w.onmessage = ({ data }) => {
      const p = espera.get(data.id);
      if (!p) return;
      espera.delete(data.id);
      if (data.error) p.reject(new Error(data.error)); else p.resolve(data.paso);
    };
    w.onerror = (e) => {
      espera.forEach((p) => p.reject(new Error(e.message || 'Error en el motor')));
      espera.clear();
    };
    worker.current = w;
    // Calienta el modelo: descarga y arma el bosque mientras la persona lee la pantalla inicial
    const id = ++siguienteId.current;
    espera.set(id, { resolve: () => {}, reject: () => {} });
    w.postMessage({ id, respuestas: {}, orden: [] });
    return () => { w.terminate(); espera.clear(); };
  }, []);
  return useCallback((respuestas, orden) => new Promise((resolve, reject) => {
    const id = ++siguienteId.current;
    pendientes.current.set(id, { resolve, reject });
    worker.current.postMessage({ id, respuestas, orden });
  }), []);
}

// Texto que aparece letra por letra (las palabras no se cortan al saltar de línea)
function TextoLetras({ texto, className, retraso = 0 }) {
  const palabras = texto.split(' ');
  let i = 0;
  return (
    <span className={className} aria-label={texto}>
      {palabras.map((p, w) => (
        <span key={w} className="ide-palabra" aria-hidden="true">
          {[...p].map((letra) => {
            const n = i++;
            return (
              <motion.span
                key={n}
                className="ide-letra"
                initial={{ opacity: 0, y: 6, filter: 'blur(5px)' }}
                animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
                transition={{ delay: retraso + n * 0.02, duration: 0.32, ease: 'easeOut' }}
              >
                {letra}
              </motion.span>
            );
          })}
          {w < palabras.length - 1 ? ' ' : null}
        </span>
      ))}
    </span>
  );
}

// Anillo fino alrededor de la esfera: se llena con la probabilidad de la más probable,
// con el mismo color que la esfera (azul → dorado → riesgo)
function AnilloConfianza({ probabilidad, confianza, riesgo }) {
  const color = `rgb(${colorConfianza(confianza, riesgo).join(', ')})`;
  const lleno = Math.max(0, Math.min(1, probabilidad)) * 100;
  return (
    <svg className="ide-anillo" viewBox="-50 -50 100 100" aria-hidden="true">
      <circle className="ide-anillo-pista" r="46" pathLength="100" />
      <motion.circle
        className="ide-anillo-lleno"
        r="46"
        pathLength="100"
        initial={false}
        animate={{ strokeDashoffset: 100 - lleno, stroke: color }}
        transition={{ type: 'spring', stiffness: 40, damping: 16 }}
        style={{ filter: `drop-shadow(0 0 1.5px ${color})` }}
      />
    </svg>
  );
}

// Tarjeta del sistema: encabezado de galaxia con texto dorado (y botones a los lados) y contenido blanco
function Tarjeta({ titulo, izquierda, derecha, className = '', children }) {
  return (
    <section className={`ide-tarjeta ${className}`}>
      <header className="ide-tarjeta-titulo">
        <SpaceGL />
        <div className="ide-titulo-lado is-izquierda">{izquierda}</div>
        <AnimatePresence mode="wait" initial={false}>
          <motion.span key={titulo} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} transition={{ duration: 0.2 }}>
            {titulo}
          </motion.span>
        </AnimatePresence>
        <div className="ide-titulo-lado is-derecha">{derecha}</div>
      </header>
      <div className="ide-tarjeta-contenido">{children}</div>
    </section>
  );
}

function ListaRespuestas({ historial, alElegir, habilitado }) {
  if (!historial.length) return null;
  return (
    <ol className="ide-lista">
      <AnimatePresence initial={false}>
        {historial.map((h, i) => {
          const p = PREGUNTAS.find((q) => q.id === h.id);
          return (
            <motion.li key={h.id} layout initial={{ opacity: 0, x: -14 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -14 }} transition={{ duration: 0.3 }}>
              {/* No es <button>: los botones del sistema se pintan de blanco con una regla global */}
              <div
                role="button"
                tabIndex={habilitado ? 0 : -1}
                aria-disabled={!habilitado}
                className={`ide-fila is-boton${habilitado ? '' : ' is-inactiva'}`}
                onClick={() => habilitado && alElegir(i)}
                onKeyDown={(e) => { if (habilitado && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); e.stopPropagation(); alElegir(i); } }}
                title="Volver a esta pregunta"
              >
                <span>{p?.resumen}</span>
                <span className={`ide-respuesta is-${h.respuesta}`}>{TEXTO_RESPUESTA[h.respuesta]}</span>
              </div>
            </motion.li>
          );
        })}
      </AnimatePresence>
    </ol>
  );
}

function ListaEnfermedades({ filas }) {
  return (
    <ul className="ide-lista">
      {filas.map((f) => (
        <motion.li key={f.clase} layout transition={{ type: 'spring', stiffness: 220, damping: 28 }}>
          <div className={`ide-fila is-enfermedad${f.descartada ? ' is-descartada' : ''}${f.ganadora ? ' is-ganadora' : ''}`}>
            <span className="ide-tachable">{f.nombre}</span>
          </div>
        </motion.li>
      ))}
    </ul>
  );
}

export default function IdentificarEnfermedades() {
  const navigate = useNavigate();
  const pedirPaso = useMotor();
  const turno = useRef(0);
  const celular = useMedia(CELULAR);
  const [usar3D, setUsar3D] = useState(puedeUsar3D);
  const [listo3D, setListo3D] = useState(false); // la esfera 3D ya dibujó su primer cuadro
  const [pestana, setPestana] = useState('respuestas');

  // fase: inicio · pensando · pregunta · revelacion · resultado
  const [fase, setFase] = useState('inicio');
  const [historial, setHistorial] = useState([]); // [{ id, respuesta }]
  const [pasos, setPasos] = useState([]);         // pasos[i] = paso del motor tras i respuestas
  const [error, setError] = useState('');
  const [enfermedades, setEnfermedades] = useState([]);

  useEffect(() => {
    obtenerEnfermedades().then((l) => setEnfermedades(Array.isArray(l) ? l : [])).catch(() => setEnfermedades([]));
  }, []);

  // Enfermedad de la base de datos para una clase del modelo (Yellow_Fever → Fiebre amarilla)
  const enBD = useCallback((clase) => {
    const buscados = [normalizar(clase), normalizar(NOMBRES[clase])];
    return enfermedades.find((e) => buscados.includes(normalizar(e.nombre))) || null;
  }, [enfermedades]);
  const nombreDe = useCallback((clase) => enBD(clase)?.nombre || NOMBRES[clase] || clase, [enBD]);

  const paso = pasos[historial.length] || pasos[pasos.length - 1] || null;
  const mejor = paso?.ranking[0];
  const bdMejor = mejor ? enBD(mejor.clase) : null;
  const colorRiesgo = bdMejor ? ESFERA.riesgo[bdMejor.nivel_riesgo] : null;
  const confianza = mejor ? Math.max(0, Math.min(1, (mejor.probabilidad - 0.2) / (UMBRAL_CONFIANZA - 0.2))) : 0;
  const enResultado = fase === 'resultado';
  const seguro = Boolean(paso?.confiado);

  const avanzar = useCallback(async (nuevoHistorial) => {
    const miTurno = ++turno.current;
    setHistorial(nuevoHistorial);
    setFase('pensando');
    setError('');
    const respuestas = Object.fromEntries(nuevoHistorial.map((h) => [h.id, h.respuesta]));
    try {
      const [nuevo] = await Promise.all([pedirPaso(respuestas, nuevoHistorial.map((h) => h.id)), esperar(PENSAR_MS)]);
      if (miTurno !== turno.current) return;
      setPasos((prev) => [...prev.slice(0, nuevoHistorial.length), nuevo]);
      if (!nuevo.terminado) { setFase('pregunta'); return; }
      setFase('revelacion');
      await esperar(REVELAR_MS);
      if (miTurno === turno.current) setFase('resultado');
    } catch (e) {
      console.error('Error del motor de enfermedades:', e);
      if (miTurno === turno.current) { setError('NO SE PUDO PENSAR LA SIGUIENTE PREGUNTA'); setFase('inicio'); }
    }
  }, [pedirPaso]);

  const comenzar = () => { setPasos([]); avanzar([]); };

  const responder = useCallback((respuesta) => {
    if (fase !== 'pregunta' || !paso?.pregunta) return;
    avanzar([...historial, { id: paso.pregunta.id, respuesta }]);
  }, [fase, paso, historial, avanzar]);

  // Volver al punto de la respuesta i (se vuelve a hacer esa pregunta). El paso ya está guardado
  const puedeVolver = (fase === 'pregunta' || fase === 'resultado') && historial.length > 0;
  const volverA = useCallback((i) => {
    if (!puedeVolver || i < 0 || i >= historial.length) return;
    turno.current++;
    setHistorial(historial.slice(0, i));
    setPasos((prev) => prev.slice(0, i + 1));
    setFase('pregunta');
  }, [historial, puedeVolver]);
  const volver = () => volverA(historial.length - 1);

  const reiniciar = () => {
    turno.current++;
    setHistorial([]);
    setPasos([]);
    setError('');
    setFase('inicio');
  };

  // Teclado: S = SÍ, N = NO, ? = NO SÉ, Retroceso = VOLVER, Enter = COMENZAR.
  // Un solo listener que llama siempre al manejador del último render (sin perder teclas
  // pulsadas justo cuando aparece la pregunta)
  const manejarTecla = useRef(null);
  manejarTecla.current = (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
    if (e.target instanceof HTMLElement && e.target.closest('input, textarea, select, [contenteditable="true"]')) return;
    const k = e.key.toLowerCase();
    // preventDefault: si el foco está en COMENZAR, el navegador ya no lo pulsa otra vez (no arranca dos veces)
    if (fase === 'inicio' && k === 'enter') { e.preventDefault(); comenzar(); return; }
    if (fase === 'pregunta') {
      if (k === 's') responder(SI);
      else if (k === 'n') responder(NO);
      else if (k === '?' || k === '¿') responder(NO_SE);
    }
    if (k === 'backspace' && puedeVolver) { e.preventDefault(); volver(); }
  };
  useEffect(() => {
    const tecla = (e) => manejarTecla.current(e);
    window.addEventListener('keydown', tecla);
    return () => window.removeEventListener('keydown', tecla);
  }, []);

  const estadoEsfera = fase === 'pensando' ? 'pensando' : fase === 'revelacion' ? 'revelacion' : enResultado ? 'resultado' : 'espera';
  const respaldo = <EsferaCSS estado={estadoEsfera} confianza={confianza} riesgo={colorRiesgo} />;

  const podio = useMemo(() => (paso?.ranking || []).map((r) => ({
    clave: r.clase, probabilidad: r.probabilidad, nombre: nombreDe(r.clase), titulo: nombreDe(r.clase),
  })), [paso, nombreDe]);

  // ENFERMEDADES: en juego arriba (en orden alfabético), descartadas al final; en el resultado la ganadora primero
  const filasEnfermedades = useMemo(() => {
    const descartadas = new Set((paso?.descartadas || []).map((k) => paso.ranking.find((r) => r.indice === k)?.clase));
    const ganadora = enResultado && seguro ? mejor?.clase : null;
    return CLASES.map((clase) => ({ clase, nombre: nombreDe(clase), descartada: descartadas.has(clase), ganadora: clase === ganadora }))
      .sort((a, b) => (b.ganadora - a.ganadora) || (a.descartada - b.descartada) || a.nombre.localeCompare(b.nombre, 'es'));
  }, [paso, enResultado, seguro, mejor, nombreDe]);

  const preguntaActual = fase === 'pregunta' ? paso?.pregunta : null;
  const numero = historial.length + 1;
  const tituloCentral = enResultado || fase === 'revelacion' ? 'RESULTADO' : `PREGUNTA ${numero}`;
  const alFallar3D = useCallback(() => setUsar3D(false), []);
  const alListo3D = useCallback(() => setListo3D(true), []);

  const botonVolver = fase !== 'inicio' && (
    <button type="button" className="ide-cuadrado" onClick={volver} disabled={!puedeVolver} aria-label="Volver a la pregunta anterior (Retroceso)" title="Volver (Retroceso)">
      <Undo2 size={18} strokeWidth={2} />
    </button>
  );
  const botonesResultado = enResultado && (
    <>
      <button
        type="button"
        className="ide-cuadrado"
        onClick={() => navigate(`/explorar-enfermedades?enfermedad=${encodeURIComponent(bdMejor.id)}`)}
        disabled={!bdMejor}
        aria-label={bdMejor ? `Ver la ficha de ${bdMejor.nombre}` : 'Ficha no disponible'}
        title={bdMejor ? 'Ver ficha' : 'Ficha no disponible'}
      >
        <Eye size={18} strokeWidth={2} />
      </button>
      <button type="button" className="ide-cuadrado" onClick={reiniciar} aria-label="Empezar de nuevo" title="Empezar de nuevo">
        <Escoba size={18} />
      </button>
    </>
  );

  const tarjetaRespuestas = (
    <Tarjeta titulo="TUS RESPUESTAS" className="is-lateral">
      <ListaRespuestas historial={historial} alElegir={volverA} habilitado={puedeVolver} />
    </Tarjeta>
  );
  const tarjetaEnfermedades = (
    <Tarjeta titulo="ENFERMEDADES" className="is-lateral">
      <ListaEnfermedades filas={filasEnfermedades} />
    </Tarjeta>
  );

  return (
    <MotionConfig reducedMotion="user">
      <div className="dashboard-page identificar-enfermedades-root">
        <SharedDashboardBar />

        <main className="dashboard-content">
          <div className="dashboard-frame ide-marco">
            <SpaceGL />

            <div className={`ide-escenario${celular ? ' is-celular' : ''}`}>
              {!celular && <div className="ide-columna is-izquierda">{tarjetaRespuestas}</div>}

              {/* CENTRO: esfera con el anillo de confianza y, debajo, la tarjeta de pregunta / resultado */}
              <div className="ide-centro">
                <div className="ide-orbe-caja">
                  <div className="ide-orbe">
                    <div className="ide-orbe-esfera">
                      {/* La esfera CSS queda debajo mientras la 3D carga y se desvanece cuando ya pintó */}
                      <AnimatePresence initial={false}>
                        {(!usar3D || !listo3D) && (
                          <motion.div key="css" className="ide-capa" exit={{ opacity: 0 }} transition={{ duration: 0.5 }}>{respaldo}</motion.div>
                        )}
                      </AnimatePresence>
                      {usar3D && (
                        <Respaldo3D alFallar={alFallar3D}>
                          <Suspense fallback={null}>
                            <EsferaGL estado={estadoEsfera} confianza={confianza} riesgo={colorRiesgo} onFallo={alFallar3D} onListo={alListo3D} />
                          </Suspense>
                        </Respaldo3D>
                      )}
                    </div>
                    <AnilloConfianza probabilidad={fase === 'inicio' ? 0 : mejor?.probabilidad || 0} confianza={confianza} riesgo={colorRiesgo} />
                  </div>
                </div>

                {/* Zona de alto fijo bajo la esfera: el orbe mide lo mismo en todos los estados (sin saltos) */}
                <div className="ide-zona">
                  <AnimatePresence mode="wait" initial={false}>
                    {fase === 'inicio' ? (
                      <motion.div key="inicio" className="ide-inicio" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.25 }}>
                        {error && <p className="ide-error" role="alert">{error}</p>}
                        <div className="ide-botonera is-unica">
                          <SpaceGL />
                          <motion.button type="button" className="ide-boton" onClick={comenzar} whileTap={{ scale: 0.97, y: 1 }} transition={{ type: 'spring', stiffness: 500, damping: 30 }} autoFocus>COMENZAR</motion.button>
                        </div>
                      </motion.div>
                    ) : (
                      <motion.div key="juego" className="ide-zona-tarjeta" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.3 }}>
                        <Tarjeta titulo={tituloCentral} izquierda={botonVolver} derecha={botonesResultado} className="is-central">
                          <AnimatePresence mode="wait">
                            {(fase === 'pregunta' || fase === 'pensando' || fase === 'revelacion') && (
                              <motion.div key="juego" className="ide-bloque" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.25 }}>
                                <div className="ide-pregunta-caja" aria-live="polite">
                                  <AnimatePresence mode="wait">
                                    {preguntaActual && (
                                      <motion.p
                                        key={preguntaActual.id}
                                        className="ide-pregunta"
                                        initial={{ opacity: 0, y: 12 }}
                                        animate={{ opacity: 1, y: 0 }}
                                        exit={{ opacity: 0, y: -12, transition: { duration: 0.2 } }}
                                        transition={{ duration: 0.28 }}
                                      >
                                        <TextoLetras texto={preguntaActual.texto.toUpperCase()} />
                                      </motion.p>
                                    )}
                                  </AnimatePresence>
                                </div>
                                <div className="ide-botonera">
                                  <SpaceGL />
                                  {[[SI, 'SÍ', 'S'], [NO, 'NO', 'N'], [NO_SE, 'NO SÉ', '?']].map(([valor, texto, atajo]) => (
                                    <motion.button
                                      key={valor}
                                      type="button"
                                      className="ide-boton"
                                      onClick={() => responder(valor)}
                                      disabled={fase !== 'pregunta'}
                                      whileTap={{ scale: 0.97, y: 1 }}
                                      transition={{ type: 'spring', stiffness: 500, damping: 30 }}
                                      title={`${texto} (tecla ${atajo})`}
                                    >
                                      {texto}
                                    </motion.button>
                                  ))}
                                </div>
                              </motion.div>
                            )}

                            {enResultado && paso && (
                              <motion.div key="resultado" className="ide-bloque is-resultado" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.4 }}>
                                {seguro ? (
                                  <>
                                    <p className="ide-antetitulo"><TextoLetras texto="PODRÍAS TENER…" /></p>
                                    <motion.h1 className="ide-nombre" initial={{ opacity: 0, letterSpacing: '0.4em' }} animate={{ opacity: 1, letterSpacing: '0.04em' }} transition={{ delay: 0.4, duration: 0.8, ease: [0.22, 1, 0.36, 1] }}>
                                      {nombreDe(mejor.clase)}
                                    </motion.h1>
                                    <motion.p className="ide-riesgo" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.9 }}>
                                      RIESGO: {RIESGO[bdMejor?.nivel_riesgo] || 'SIN DEFINIR'}
                                    </motion.p>
                                  </>
                                ) : (
                                  <>
                                    <h1 className="ide-nombre is-dudoso"><TextoLetras texto="NO PUEDO ESTAR SEGURO…" /></h1>
                                  </>
                                )}
                                <motion.div className="ide-podio" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.8, duration: 0.5 }}>
                                  <PodioDonas items={podio} />
                                </motion.div>
                                <p className="ide-aviso">Resultado orientativo.</p>
                              </motion.div>
                            )}
                          </AnimatePresence>
                        </Tarjeta>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>

                {/* Celular: TUS RESPUESTAS y ENFERMEDADES como pestañas debajo */}
                {celular && (
                  <section className="ide-tarjeta is-pestanas">
                    <header className="ide-tarjeta-titulo ide-pestanas" role="tablist">
                      <SpaceGL />
                      {[['respuestas', 'TUS RESPUESTAS'], ['enfermedades', 'ENFERMEDADES']].map(([id, texto]) => (
                        <div
                          key={id}
                          role="tab"
                          tabIndex={0}
                          aria-selected={pestana === id}
                          className={`ide-pestana${pestana === id ? ' is-activa' : ''}`}
                          onClick={() => setPestana(id)}
                          onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setPestana(id); } }}
                        >
                          {texto}
                        </div>
                      ))}
                    </header>
                    <div className="ide-tarjeta-contenido">
                      {pestana === 'respuestas'
                        ? <ListaRespuestas historial={historial} alElegir={volverA} habilitado={puedeVolver} />
                        : <ListaEnfermedades filas={filasEnfermedades} />}
                    </div>
                  </section>
                )}
              </div>

              {!celular && <div className="ide-columna is-derecha">{tarjetaEnfermedades}</div>}

            </div>
          </div>
        </main>
      </div>
    </MotionConfig>
  );
}
