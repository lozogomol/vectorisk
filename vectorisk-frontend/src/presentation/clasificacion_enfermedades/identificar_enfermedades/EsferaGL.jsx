import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { Billboard, PerformanceMonitor } from '@react-three/drei';
import * as THREE from 'three';
import { ESFERA } from '../../welcome/fondo/colores';

/**
 * Esfera mágica de /identificar-enfermedades (three.js + @react-three/fiber + drei).
 * Se carga con React.lazy solo si hay WebGL y el usuario no pidió menos movimiento.
 *
 * - Nebulosa interior: ruido simplex 3D con fbm, recorrida en 5 pasos dentro de la esfera
 *   (parece tener volumen), que gira en remolino. Azul noche, índigo y destellos dorados.
 * - Borde fresnel (halo) + un resplandor suave detrás (bloom falso, sin posprocesado).
 * - Polvo de estrellas: partículas doradas orbitando en anillos inclinados.
 * - Flota arriba y abajo y sigue un poco al mouse.
 *
 * estado: 'espera' (respira) · 'pensando' (gira y pulsa) · 'revelacion' (estalla y se rearma)
 *         · 'resultado' (brilla quieta con el color del riesgo)
 * confianza: 0..1 → el interior pasa de azul a dorado y de dorado al color del riesgo.
 */

const PARTICULAS = 650;
const DURACION_PENSAR = 0.6;     // s, pulso de "pensando"
const DURACION_REVELAR = 2.0;    // s, explosión y reorganización

// Ruido simplex 3D de Ashima Arts / Stefan Gustavson (licencia MIT)
const SIMPLEX = /* glsl */ `
vec3 mod289(vec3 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
vec4 mod289(vec4 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
vec4 permute(vec4 x) { return mod289(((x * 34.0) + 10.0) * x); }
vec4 taylorInvSqrt(vec4 r) { return 1.79284291400159 - 0.85373472095314 * r; }
float snoise(vec3 v) {
  const vec2 C = vec2(1.0 / 6.0, 1.0 / 3.0);
  const vec4 D = vec4(0.0, 0.5, 1.0, 2.0);
  vec3 i = floor(v + dot(v, C.yyy));
  vec3 x0 = v - i + dot(i, C.xxx);
  vec3 g = step(x0.yzx, x0.xyz);
  vec3 l = 1.0 - g;
  vec3 i1 = min(g.xyz, l.zxy);
  vec3 i2 = max(g.xyz, l.zxy);
  vec3 x1 = x0 - i1 + C.xxx;
  vec3 x2 = x0 - i2 + C.yyy;
  vec3 x3 = x0 - D.yyy;
  i = mod289(i);
  vec4 p = permute(permute(permute(i.z + vec4(0.0, i1.z, i2.z, 1.0)) + i.y + vec4(0.0, i1.y, i2.y, 1.0)) + i.x + vec4(0.0, i1.x, i2.x, 1.0));
  float n_ = 0.142857142857;
  vec3 ns = n_ * D.wyz - D.xzx;
  vec4 j = p - 49.0 * floor(p * ns.z * ns.z);
  vec4 x_ = floor(j * ns.z);
  vec4 y_ = floor(j - 7.0 * x_);
  vec4 x = x_ * ns.x + ns.yyyy;
  vec4 y = y_ * ns.x + ns.yyyy;
  vec4 h = 1.0 - abs(x) - abs(y);
  vec4 b0 = vec4(x.xy, y.xy);
  vec4 b1 = vec4(x.zw, y.zw);
  vec4 s0 = floor(b0) * 2.0 + 1.0;
  vec4 s1 = floor(b1) * 2.0 + 1.0;
  vec4 sh = -step(h, vec4(0.0));
  vec4 a0 = b0.xzyw + s0.xzyw * sh.xxyy;
  vec4 a1 = b1.xzyw + s1.xzyw * sh.zzww;
  vec3 p0 = vec3(a0.xy, h.x);
  vec3 p1 = vec3(a0.zw, h.y);
  vec3 p2 = vec3(a1.xy, h.z);
  vec3 p3 = vec3(a1.zw, h.w);
  vec4 norm = taylorInvSqrt(vec4(dot(p0, p0), dot(p1, p1), dot(p2, p2), dot(p3, p3)));
  p0 *= norm.x; p1 *= norm.y; p2 *= norm.z; p3 *= norm.w;
  vec4 m = max(0.5 - vec4(dot(x0, x0), dot(x1, x1), dot(x2, x2), dot(x3, x3)), 0.0);
  m = m * m;
  return 105.0 * dot(m * m, vec4(dot(p0, x0), dot(p1, x1), dot(p2, x2), dot(p3, x3)));
}
float fbm(vec3 p) {
  float v = 0.0;
  float a = 0.5;
  for (int i = 0; i < 3; i++) { v += a * snoise(p); p = p * 2.03 + vec3(1.7, 9.2, 3.1); a *= 0.5; }
  return v;
}
`;

const ESFERA_VERT = /* glsl */ `
varying vec3 vPos;
varying vec3 vNormalW;
varying vec3 vVista;
void main() {
  vPos = position;
  vec4 mundo = modelMatrix * vec4(position, 1.0);
  vNormalW = normalize(mat3(modelMatrix) * normal);
  vVista = normalize(cameraPosition - mundo.xyz);
  gl_Position = projectionMatrix * viewMatrix * mundo;
}
`;

const ESFERA_FRAG = /* glsl */ `
uniform float uTiempo;
uniform float uGiro;
uniform float uBrillo;
uniform float uConfianza;
uniform vec3 uCamObj;
uniform vec3 uNoche;
uniform vec3 uIndigo;
uniform vec3 uElectrico;
uniform vec3 uDorado;
uniform vec3 uBlanco;
uniform vec3 uInterior;
varying vec3 vPos;
varying vec3 vNormalW;
varying vec3 vVista;
${SIMPLEX}

vec3 remolino(vec3 p) {
  // gira más rápido cerca del eje: la nebulosa se enrosca como un remolino
  float a = uGiro + (1.0 - length(p.xz)) * 1.4;
  float c = cos(a), s = sin(a);
  return vec3(c * p.x - s * p.z, p.y, s * p.x + c * p.z);
}

void main() {
  vec3 ro = vPos;
  vec3 rd = normalize(vPos - uCamObj);
  float tSalida = max(-2.0 * dot(ro, rd), 0.0); // salida del rayo de la esfera de radio 1
  const int PASOS = 5;
  float dt = tSalida / float(PASOS);
  vec3 acumulado = vec3(0.0);
  float transmitido = 1.0;
  for (int i = 0; i < PASOS; i++) {
    vec3 p = ro + rd * dt * (float(i) + 0.5);
    vec3 q = remolino(p);
    float n = fbm(q * 1.7 + vec3(0.0, uTiempo * 0.04, 0.0)) * 0.5 + 0.5;
    float nucleo = 1.0 - length(p);                      // más denso hacia el centro
    float dens = smoothstep(0.3, 0.8, n) * (0.7 + nucleo);
    vec3 nube = mix(uIndigo, uElectrico, smoothstep(0.55, 0.95, n));
    nube = mix(nube, uInterior * 1.25, uConfianza * 0.95 * smoothstep(0.4, 0.9, n));
    float chispa = smoothstep(0.86, 0.97, fbm(q * 5.0 - uTiempo * 0.08) * 0.5 + 0.5);
    vec3 color = nube * dens * 1.9 + uDorado * chispa * (1.8 + uConfianza);
    float a = clamp(dens * 0.42 + chispa * 0.3, 0.0, 1.0);
    acumulado += transmitido * color * a;
    transmitido *= 1.0 - a;
  }
  vec3 N = normalize(vNormalW);
  vec3 V = normalize(vVista);
  float fresnel = pow(1.0 - max(dot(N, V), 0.0), 2.6);
  vec3 borde = mix(uElectrico, uInterior, 0.35 + 0.65 * uConfianza);
  vec3 L = normalize(vec3(-0.5, 0.8, 0.6));
  float brillo = pow(max(dot(reflect(-L, N), V), 0.0), 48.0);

  vec3 col = uNoche * transmitido + acumulado * uBrillo;
  col += borde * fresnel * (1.1 + 0.6 * uBrillo);
  col += uBlanco * brillo * 0.5;
  float alpha = clamp(0.82 + fresnel + (1.0 - transmitido) * 0.3, 0.0, 1.0);
  gl_FragColor = vec4(col, alpha);
}
`;

// Resplandor detrás de la esfera (bloom falso): plano que siempre mira a la cámara
const HALO_VERT = /* glsl */ `
varying vec2 vUv;
void main() { vUv = uv * 2.0 - 1.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
`;
const HALO_FRAG = /* glsl */ `
uniform float uBrillo;
uniform float uEscala;
uniform vec3 uColor;
varying vec2 vUv;
void main() {
  float r = length(vUv) * uEscala;           // 1.0 = borde de la esfera
  float fuera = max(r - 1.0, 0.0);
  float g = 0.5 * exp(-pow(fuera / 0.13, 2.0)) + 0.16 * exp(-fuera / 0.3);
  g *= smoothstep(uEscala, uEscala * 0.8, r);  // se apaga antes del borde del plano
  float a = clamp(g * uBrillo, 0.0, 1.0);
  gl_FragColor = vec4(uColor * g * uBrillo, a); // premultiplicado: se suma sin tapar la galaxia
}
`;

// Polvo de estrellas: cada partícula gira en su propio anillo inclinado
const POLVO_VERT = /* glsl */ `
attribute float aRadio;
attribute float aFase;
attribute float aVel;
attribute float aInclinacion;
attribute float aTam;
attribute float aAzar;
uniform float uTiempo;
uniform float uExplosion;
uniform float uPixel;
varying float vAlpha;
void main() {
  float ang = aFase + uTiempo * aVel;
  vec3 p = vec3(cos(ang) * aRadio, sin(ang * 2.0 + aFase) * 0.05, sin(ang) * aRadio);
  float ci = cos(aInclinacion), si = sin(aInclinacion);
  p = vec3(p.x, ci * p.y - si * p.z, si * p.y + ci * p.z);
  float cz = cos(aFase * 3.0), sz = sin(aFase * 3.0);
  p = vec3(cz * p.x - sz * p.y, sz * p.x + cz * p.y, p.z);
  // explosión: cada partícula sale disparada hacia afuera a su propia distancia
  vec3 dir = normalize(p + vec3(0.0001));
  p += dir * uExplosion * (1.2 + aAzar * 2.2);
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * mv;
  gl_PointSize = aTam * uPixel * (10.0 / -mv.z) * (1.0 + uExplosion * 0.6);
  float titila = 0.55 + 0.45 * sin(uTiempo * (1.5 + aAzar * 3.0) + aFase * 11.0);
  vAlpha = titila * (1.0 - uExplosion * 0.35);
}
`;
const POLVO_FRAG = /* glsl */ `
uniform vec3 uDorado;
uniform vec3 uBlanco;
varying float vAlpha;
void main() {
  float d = length(gl_PointCoord - 0.5);
  float a = smoothstep(0.5, 0.0, d);
  vec3 c = mix(uDorado, uBlanco, pow(a, 6.0) * 0.8);
  gl_FragColor = vec4(c * a * vAlpha, a * vAlpha); // premultiplicado
}
`;

// Suma de luz sobre el lienzo transparente (alfa premultiplicado): no deja cuadros negros
const SUMA = {
  transparent: true, depthWrite: false, blending: THREE.CustomBlending,
  blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor,
};

const vec = (hex) => new THREE.Color(hex);
const DORADO = vec(ESFERA.dorado);
const ELECTRICO = vec(ESFERA.electrico);
const suave = (x) => x * x * (3 - 2 * x);
const entre = (t, a, b) => Math.min(1, Math.max(0, (t - a) / (b - a)));

// Color del interior según la confianza: azul eléctrico → dorado → color del riesgo
const colorRiesgo = new THREE.Color();
function colorConfianza(confianza, riesgo, destino) {
  if (confianza < 0.5) return destino.copy(ELECTRICO).lerp(DORADO, confianza / 0.5);
  return destino.copy(DORADO).lerp(colorRiesgo.set(riesgo || ESFERA.dorado), (confianza - 0.5) / 0.5);
}

const Escena = memo(function Escena({ props }) {
  const grupo = useRef();
  const esfera = useRef();
  const halo = useRef();
  const polvo = useRef();
  const { gl, camera } = useThree();
  const reloj = useRef({ tiempo: 0, giro: 0, polvo: 0, velocidad: 1, inicioPensar: -10, inicioRevelar: -10, estadoPrevio: 'espera', ahora: 0 });
  const mouse = useRef({ x: 0, y: 0 });

  useEffect(() => {
    const mover = (e) => {
      mouse.current.x = (e.clientX / window.innerWidth) * 2 - 1;
      mouse.current.y = (e.clientY / window.innerHeight) * 2 - 1;
    };
    window.addEventListener('pointermove', mover, { passive: true });
    return () => window.removeEventListener('pointermove', mover);
  }, []);

  const uEsfera = useMemo(() => ({
    uTiempo: { value: 0 }, uGiro: { value: 0 }, uBrillo: { value: 1 }, uConfianza: { value: 0 },
    uCamObj: { value: new THREE.Vector3() },
    uNoche: { value: vec(ESFERA.noche) }, uIndigo: { value: vec(ESFERA.indigo) }, uElectrico: { value: vec(ESFERA.electrico) },
    uDorado: { value: vec(ESFERA.dorado) }, uBlanco: { value: vec(ESFERA.blanco) }, uInterior: { value: vec(ESFERA.electrico) },
  }), []);
  const uHalo = useMemo(() => ({ uBrillo: { value: 1 }, uEscala: { value: 1.75 }, uColor: { value: vec(ESFERA.electrico) } }), []);
  const uPolvo = useMemo(() => ({
    uTiempo: { value: 0 }, uExplosion: { value: 0 }, uPixel: { value: 1 },
    uDorado: { value: vec(ESFERA.dorado) }, uBlanco: { value: vec(ESFERA.blanco) },
  }), []);

  const geoPolvo = useMemo(() => {
    const g = new THREE.BufferGeometry();
    const azar = (a, b) => a + Math.random() * (b - a);
    const attr = (fn) => new THREE.BufferAttribute(Float32Array.from({ length: PARTICULAS }, fn), 1);
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(PARTICULAS * 3), 3));
    g.setAttribute('aRadio', attr(() => azar(1.18, 1.6)));
    g.setAttribute('aFase', attr(() => azar(0, Math.PI * 2)));
    g.setAttribute('aVel', attr(() => azar(0.12, 0.38) * (Math.random() < 0.15 ? -1 : 1)));
    g.setAttribute('aInclinacion', attr(() => azar(-0.5, 0.5)));
    g.setAttribute('aTam', attr(() => (Math.random() < 0.08 ? azar(5, 8) : azar(1.6, 3.6))));
    g.setAttribute('aAzar', attr(() => Math.random()));
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 5);
    return g;
  }, []);
  useEffect(() => () => geoPolvo.dispose(), [geoPolvo]);
  // Al salir de la página: libera geometrías y materiales (R3F también lo hace; esto lo asegura)
  useEffect(() => {
    const raiz = grupo.current;
    return () => raiz?.traverse((o) => { o.geometry?.dispose(); o.material?.dispose(); });
  }, []);

  const interior = useMemo(() => new THREE.Color(), []);
  const camObj = useMemo(() => new THREE.Vector3(), []);

  const cuadros = useRef(0);
  useFrame((_, deltaReal) => {
    // Avisa cuando ya se dibujó (2.º cuadro): recién ahí se quita la esfera CSS de debajo, sin parpadeo
    if (++cuadros.current === 2) props.current.onListo?.();
    const delta = Math.min(deltaReal, 0.05);
    const r = reloj.current;
    const { estado, confianza, riesgo } = props.current;
    r.ahora += delta;
    if (estado !== r.estadoPrevio) {
      if (estado === 'pensando') r.inicioPensar = r.ahora;
      if (estado === 'revelacion') r.inicioRevelar = r.ahora;
      r.estadoPrevio = estado;
    }
    const tPensar = (r.ahora - r.inicioPensar) / DURACION_PENSAR;
    const pensando = estado === 'pensando' || tPensar < 1;
    const pulso = tPensar >= 0 && tPensar < 1 ? Math.sin(Math.PI * tPensar) : 0;
    const tRev = r.ahora - r.inicioRevelar;
    const revelando = (estado === 'revelacion' || estado === 'resultado') && tRev < DURACION_REVELAR;

    // Velocidad del tiempo interno: más rápida al pensar y al revelar
    const objetivo = revelando ? 5 : pensando ? 4 : 1;
    r.velocidad += (objetivo - r.velocidad) * Math.min(1, delta * 6);
    r.tiempo += delta * r.velocidad;
    r.giro += delta * 0.12 * r.velocidad;
    r.polvo += delta * r.velocidad;

    // Explosión y reorganización: carga → estalla → flota → vuelve a armarse
    let escala = 1 + 0.018 * Math.sin(r.ahora * 1.3) + 0.06 * pulso; // respira + pulso al pensar
    let explosion = 0;
    let brillo = 1 + 0.5 * pulso + 0.35 * confianza;
    if (estado === 'revelacion' || estado === 'resultado') {
      if (revelando) {
        const carga = suave(entre(tRev, 0, 0.35));
        const estalla = suave(entre(tRev, 0.35, 0.6));
        const vuelve = suave(entre(tRev, 1.0, DURACION_REVELAR));
        explosion = estalla * (1 - vuelve);
        escala = (1 + 0.12 * carga) * (1 - 0.95 * estalla) + 0.95 * vuelve * estalla + 0.05 * Math.sin(vuelve * Math.PI);
        brillo = 1 + 2.4 * carga * (1 - vuelve) + 0.9 * vuelve + 1.5 * Math.max(0, 1 - Math.abs(tRev - 0.45) / 0.15);
      } else {
        brillo = 1.9 + 0.12 * Math.sin(r.ahora * 1.6);
        escala = 1 + 0.012 * Math.sin(r.ahora * 1.1);
      }
    }

    // Flota y sigue un poco al mouse
    if (grupo.current) {
      grupo.current.position.y = Math.sin(r.ahora * 0.9) * 0.06;
      grupo.current.rotation.y += (mouse.current.x * 0.35 - grupo.current.rotation.y) * Math.min(1, delta * 2.5);
      grupo.current.rotation.x += (mouse.current.y * 0.22 - grupo.current.rotation.x) * Math.min(1, delta * 2.5);
    }
    if (esfera.current) {
      esfera.current.scale.setScalar(Math.max(0.001, escala));
      esfera.current.updateMatrixWorld();
      camObj.copy(camera.position);
      esfera.current.worldToLocal(camObj);
      uEsfera.uCamObj.value.copy(camObj);
    }

    colorConfianza(confianza, riesgo, interior);
    const k = Math.min(1, delta * 2.5);
    uEsfera.uInterior.value.lerp(interior, k);
    uEsfera.uConfianza.value += (confianza - uEsfera.uConfianza.value) * k;
    uEsfera.uTiempo.value = r.tiempo;
    uEsfera.uGiro.value = r.giro;
    uEsfera.uBrillo.value = brillo;
    uHalo.uBrillo.value = 0.5 + 0.3 * (brillo - 1) + 0.15 * confianza;
    uHalo.uColor.value.copy(ELECTRICO).lerp(uEsfera.uInterior.value, 0.3 + 0.7 * uEsfera.uConfianza.value);
    if (halo.current) halo.current.scale.setScalar(0.6 + 0.4 * Math.max(escala, 0.3));
    uPolvo.uTiempo.value = r.polvo;
    uPolvo.uExplosion.value = explosion;
    uPolvo.uPixel.value = gl.getPixelRatio();
    if (polvo.current) polvo.current.rotation.y = r.giro * 0.4;
  });

  return (
    <group ref={grupo}>
      <Billboard>
        <mesh ref={halo} renderOrder={0}>
          <planeGeometry args={[3.5, 3.5]} />
          <shaderMaterial vertexShader={HALO_VERT} fragmentShader={HALO_FRAG} uniforms={uHalo} {...SUMA} />
        </mesh>
      </Billboard>
      <mesh ref={esfera} renderOrder={1}>
        <sphereGeometry args={[1, 96, 96]} />
        <shaderMaterial vertexShader={ESFERA_VERT} fragmentShader={ESFERA_FRAG} uniforms={uEsfera} transparent />
      </mesh>
      <points ref={polvo} geometry={geoPolvo} renderOrder={2}>
        <shaderMaterial vertexShader={POLVO_VERT} fragmentShader={POLVO_FRAG} uniforms={uPolvo} {...SUMA} />
      </points>
    </group>
  );
});

// Opciones fijas del lienzo (objetos constantes: un render del padre nunca reconfigura el renderer)
const CAMARA = { position: [0, 0, 10], fov: 35 };
const OPCIONES_GL = { antialias: true, alpha: true, powerPreference: 'high-performance' };
const MEDIDA = { scroll: false, debounce: { scroll: 0, resize: 0 } }; // se ajusta al instante al redimensionar
const MAX_DPR = Math.min(typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1, 1.5);

function EsferaGL({ estado, confianza, riesgo, onFallo, onListo }) {
  // Los cambios de estado no vuelven a renderizar la escena: se leen en cada cuadro
  const props = useRef({ estado, confianza, riesgo, onListo });
  props.current = { estado, confianza, riesgo, onListo };
  const alFallar = useRef(onFallo);
  alFallar.current = onFallo;

  // Resolución fija (hasta 1.5×). Solo baja a 1× una vez si la laptop no da abasto de forma
  // sostenida: nunca sube y baja (eso pixela y hace parpadear la esfera)
  const [dpr, setDpr] = useState(MAX_DPR);
  const [visible, setVisible] = useState(() => typeof document === 'undefined' || !document.hidden);
  const montado = useRef(true);
  const quitarEscucha = useRef(null);

  // Pestaña oculta: la animación se detiene por completo
  useEffect(() => {
    montado.current = true;
    const cambiar = () => setVisible(!document.hidden);
    document.addEventListener('visibilitychange', cambiar);
    return () => {
      // Al salir, R3F libera el renderer y fuerza la pérdida del contexto: no es un fallo
      montado.current = false;
      quitarEscucha.current?.();
      document.removeEventListener('visibilitychange', cambiar);
    };
  }, []);

  const alCrear = useCallback(({ gl }) => {
    gl.setClearColor(0x000000, 0);
    const perdido = (e) => { e.preventDefault(); if (montado.current) alFallar.current?.(); };
    gl.domElement.addEventListener('webglcontextlost', perdido, { once: true });
    quitarEscucha.current = () => gl.domElement.removeEventListener('webglcontextlost', perdido);
  }, []);
  const bajarResolucion = useCallback(() => setDpr(1), []);

  return (
    <Canvas
      className="ide-esfera-canvas"
      dpr={dpr}
      resize={MEDIDA}
      frameloop={visible ? 'always' : 'never'}
      camera={CAMARA}
      gl={OPCIONES_GL}
      onCreated={alCrear}
      aria-hidden="true"
    >
      <PerformanceMonitor flipflops={3} onFallback={bajarResolucion} />
      <Escena props={props} />
    </Canvas>
  );
}

// memo: los renders de la página (cada pregunta) no tocan el lienzo; los cambios llegan por props.current
export default memo(EsferaGL);
