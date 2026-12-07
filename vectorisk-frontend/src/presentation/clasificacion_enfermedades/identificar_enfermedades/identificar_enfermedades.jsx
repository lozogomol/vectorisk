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
import { MAX_PREGUNTAS, NO, NO_SE, PREGUNTAS, SI, UMBRAL_CONFIANZA } from './motor';
import EsferaCSS from './EsferaCSS';
import '../../dashboard/Dashboard.css';
import './identificar_enfermedades.css';

// La esfera 3D (three.js) solo se descarga si se va a usar
const EsferaGL = lazy(() => import('./EsferaGL'));

const PENSAR_MS = 600;     // pulso de la esfera entre preguntas
const REVELAR_MS = 1300;   // explosión antes de mostrar el resultado (la esfera termina de armarse después)
const RIESGO = { BAJO: 'BAJO', MEDIO: 'MEDIO', ALTO: 'ALTO', MUY_ALTO: 'MUY ALTO' };

// Nombres del modelo → nombres en español (si la enfermedad no está en la base de datos)
const NOMBRES = { Chikungunya: 'Chikungunya', Dengue: 'Dengue', Malaria: 'Malaria', Yellow_Fever: 'Fiebre amarilla', Zika: 'Zika' };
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

// Si la escena 3D falla (shader, contexto), queda la esfera CSS en su lugar
class Respaldo3D extends Component {
  constructor(props) { super(props); this.state = { fallo: false }; }
  static getDerivedStateFromError() { return { fallo: true }; }
  componentDidCatch(e) { console.warn('Esfera 3D no disponible, se usa la de CSS:', e?.message); }
  render() { return this.state.fallo ? this.props.respaldo : this.props.children; }
}

// Motor en un Web Worker: devuelve una promesa por pedido y descarta respuestas viejas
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
                initial={{ opacity: 0, y: 8, filter: 'blur(6px)' }}
                animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
                transition={{ delay: retraso + n * 0.022, duration: 0.35, ease: 'easeOut' }}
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

// Anillo de 12 estrellas alrededor de la esfera: se encienden en dorado con cada respuesta
function AnilloEstrellas({ encendidas }) {
  const estrella = 'M0,-1 L0.29,-0.4 L0.95,-0.31 L0.47,0.15 L0.59,0.81 L0,0.5 L-0.59,0.81 L-0.47,0.15 L-0.95,-0.31 L-0.29,-0.4 Z';
  return (
    <svg className="ide-anillo" viewBox="-100 -100 200 200" aria-hidden="true">
      {Array.from({ length: MAX_PREGUNTAS }, (_, i) => {
        const ang = (i / MAX_PREGUNTAS) * Math.PI * 2 - Math.PI / 2;
        const on = i < encendidas;
        return (
          <g key={i} transform={`translate(${Math.cos(ang) * 92} ${Math.sin(ang) * 92})`}>
            <motion.path
              d={estrella}
              className={`ide-estrella${on ? ' is-on' : ''}`}
              initial={false}
              animate={on ? { scale: [3.6, 6.4, 4.2], rotate: [0, 72, 72] } : { scale: 3.2, rotate: 0 }}
              transition={{ duration: 0.55, ease: 'easeOut' }}
            />
          </g>
        );
      })}
    </svg>
  );
}

function Tarjeta({ titulo, children, className = '' }) {
  return (
    <div className={`ide-tarjeta ${className}`}>
      <span className="ide-tarjeta-titulo"><SpaceGL />{titulo}</span>
      <div className="ide-tarjeta-contenido">{children}</div>
    </div>
  );
}

export default function IdentificarEnfermedades() {
  const navigate = useNavigate();
  const pedirPaso = useMotor();
  const turno = useRef(0);
  const [usar3D, setUsar3D] = useState(puedeUsar3D);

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

  // VOLVER: deshace la última respuesta al instante (el paso anterior ya está guardado)
  const volver = useCallback(() => {
    if (!historial.length || !(fase === 'pregunta' || fase === 'resultado')) return;
    turno.current++;
    const n = historial.length - 1;
    setHistorial(historial.slice(0, n));
    setPasos((prev) => prev.slice(0, n + 1));
    setFase('pregunta');
  }, [historial, fase]);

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
    // (Enter sobre un botón ya lo pulsa el navegador: no se arranca dos veces)
    if (fase === 'inicio' && k === 'enter' && !e.target.closest?.('button')) { e.preventDefault(); comenzar(); return; }
    if (fase === 'pregunta') {
      if (k === 's') responder(SI);
      else if (k === 'n') responder(NO);
      else if (k === '?' || k === '¿') responder(NO_SE);
    }
    if (k === 'backspace' && (fase === 'pregunta' || fase === 'resultado') && historial.length) { e.preventDefault(); volver(); }
  };
  useEffect(() => {
    const tecla = (e) => manejarTecla.current(e);
    window.addEventListener('keydown', tecla);
    return () => window.removeEventListener('keydown', tecla);
  }, []);

  const estadoEsfera = fase === 'pensando' ? 'pensando' : fase === 'revelacion' ? 'revelacion' : fase === 'resultado' ? 'resultado' : 'espera';
  const respaldo = <EsferaCSS estado={estadoEsfera} confianza={confianza} riesgo={colorRiesgo} />;
  const enResultado = fase === 'resultado';
  const seguro = Boolean(paso?.confiado);

  const podio = useMemo(() => (paso?.ranking || []).map((r) => ({
    clave: r.clase, probabilidad: r.probabilidad, nombre: nombreDe(r.clase), titulo: nombreDe(r.clase),
  })), [paso, nombreDe]);
  const marcadas = historial.filter((h) => h.respuesta === SI).map((h) => PREGUNTAS.find((p) => p.id === h.id));
  const cuenta = (r) => historial.filter((h) => h.respuesta === r).length;
  const preguntaActual = fase === 'pregunta' || fase === 'pensando' ? paso?.pregunta : null;

  return (
    <MotionConfig reducedMotion="user">
      <div className="dashboard-page identificar-enfermedades-root">
        <SharedDashboardBar />

        <main className="dashboard-content">
          <div className="dashboard-frame ide-marco">
            <SpaceGL />

            <div className={`ide-escenario is-${enResultado ? 'resultado' : 'juego'}`}>
              {/* ESFERA + ANILLO DE PROGRESO */}
              <motion.div layout transition={{ duration: 0.8, ease: [0.22, 1, 0.36, 1] }} className="ide-orbe">
                <div className="ide-orbe-esfera">
                  {usar3D ? (
                    <Respaldo3D respaldo={respaldo}>
                      <Suspense fallback={respaldo}>
                        <EsferaGL estado={estadoEsfera} confianza={confianza} riesgo={colorRiesgo} onFallo={() => setUsar3D(false)} />
                      </Suspense>
                    </Respaldo3D>
                  ) : respaldo}
                </div>
                <AnilloEstrellas encendidas={historial.length} />
              </motion.div>

              <div className="ide-panel">
                <AnimatePresence mode="wait">
                  {fase === 'inicio' && (
                    <motion.div key="inicio" className="ide-bloque" initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -16 }} transition={{ duration: 0.4 }}>
                      <h1 className="ide-pregunta"><TextoLetras texto="PIENSA EN TUS SÍNTOMAS…" /></h1>
                      {error && <p className="ide-error" role="alert">{error}</p>}
                      <div className="ide-botones">
                        <motion.button type="button" className="ide-boton is-comenzar" onClick={comenzar} whileTap={{ scale: 0.94 }} autoFocus>
                          COMENZAR
                        </motion.button>
                      </div>
                    </motion.div>
                  )}

                  {(fase === 'pregunta' || fase === 'pensando') && (
                    <motion.div key="juego" className="ide-bloque" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, y: -16 }} transition={{ duration: 0.3 }}>
                      <div className="ide-pregunta-caja" aria-live="polite">
                        <AnimatePresence mode="wait">
                          {fase === 'pregunta' && preguntaActual && (
                            <motion.h1
                              key={preguntaActual.id}
                              className="ide-pregunta"
                              initial={{ opacity: 0, y: 18 }}
                              animate={{ opacity: 1, y: 0 }}
                              exit={{ opacity: 0, y: -18, transition: { duration: 0.22 } }}
                              transition={{ duration: 0.3 }}
                            >
                              <TextoLetras texto={preguntaActual.texto.toUpperCase()} />
                            </motion.h1>
                          )}
                        </AnimatePresence>
                      </div>
                      <div className="ide-botones">
                        <motion.button
                          type="button"
                          className="ide-boton is-volver"
                          onClick={volver}
                          disabled={!historial.length || fase !== 'pregunta'}
                          whileTap={{ scale: 0.9 }}
                          aria-label="Volver a la pregunta anterior (Retroceso)"
                          title="Volver (Retroceso)"
                        >
                          <Undo2 size={18} strokeWidth={2} />
                        </motion.button>
                        {[[SI, 'SÍ', 'S'], [NO, 'NO', 'N'], [NO_SE, 'NO SÉ', '?']].map(([valor, texto, atajo]) => (
                          <motion.button
                            key={valor}
                            type="button"
                            className="ide-boton"
                            onClick={() => responder(valor)}
                            disabled={fase !== 'pregunta'}
                            whileTap={{ scale: 0.93, y: 2 }}
                            title={`${texto} (tecla ${atajo})`}
                          >
                            {texto}
                          </motion.button>
                        ))}
                      </div>
                    </motion.div>
                  )}

                  {enResultado && paso && (
                    <motion.div key="resultado" className="ide-resultado" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.5 }}>
                      <div className="ide-veredicto">
                        {seguro ? (
                          <>
                            <p className="ide-antetitulo"><TextoLetras texto="PODRÍAS TENER…" /></p>
                            <motion.h1 className="ide-nombre" initial={{ opacity: 0, scale: 0.9, letterSpacing: '0.5em' }} animate={{ opacity: 1, scale: 1, letterSpacing: '0.08em' }} transition={{ delay: 0.45, duration: 0.9, ease: [0.22, 1, 0.36, 1] }}>
                              {nombreDe(mejor.clase)}
                            </motion.h1>
                            <motion.p className="ide-riesgo" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 1.0, duration: 0.5 }}>
                              RIESGO: {RIESGO[bdMejor?.nivel_riesgo] || 'SIN DEFINIR'}
                            </motion.p>
                          </>
                        ) : (
                          <>
                            <h1 className="ide-nombre is-dudoso"><TextoLetras texto="NO PUEDO ESTAR SEGURO…" /></h1>
                            <motion.p className="ide-riesgo" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.7 }}>
                              ESTAS SON LAS 3 MÁS PROBABLES
                            </motion.p>
                          </>
                        )}
                      </div>

                      <motion.div className="ide-tarjetas" initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.9, duration: 0.6 }}>
                        <Tarjeta titulo="PROBABILIDADES" className="is-probabilidades">
                          <PodioDonas items={podio} />
                        </Tarjeta>
                        <Tarjeta titulo="TUS RESPUESTAS" className="is-respuestas">
                          {marcadas.length ? (
                            <ul className="ide-marcadas">
                              {marcadas.map((p) => <li key={p.id}>{p.resumen}</li>)}
                            </ul>
                          ) : (
                            <p className="ide-vacio">NINGÚN SÍNTOMA MARCADO CON SÍ</p>
                          )}
                          <p className="ide-cuenta">
                            {historial.length} PREGUNTAS · {cuenta(SI)} SÍ · {cuenta(NO)} NO · {cuenta(NO_SE)} NO SÉ
                          </p>
                        </Tarjeta>
                      </motion.div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            </div>

            {/* BOTONES CUADRADOS (como en las demás páginas): ver la ficha y empezar de nuevo */}
            <AnimatePresence>
              {enResultado && (
                <motion.div className="ide-botones-cuadrados" initial={{ opacity: 0, x: 12 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0 }} transition={{ delay: 1.1 }}>
                  <SpaceGL />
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
                </motion.div>
              )}
            </AnimatePresence>

            <p className="ide-aviso">RESULTADO ORIENTATIVO. NO REEMPLAZA EL DIAGNÓSTICO DE UN PROFESIONAL DE SALUD.</p>
          </div>
        </main>
      </div>
    </MotionConfig>
  );
}
