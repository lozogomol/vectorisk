import { useEffect, useRef, useState } from 'react';
import NebulaCanvas from './NebulaCanvas';
import { ESPACIO, hexAVec } from './colores';

/**
 * Espacio profundo realista (WebGL), colores en colores.js: nebulosa de ruido fractal con deformación
 * de dominio, vetas de polvo oscuro y tres capas de estrellas con paralaje.
 * Todo fluye muy lento y sin repetirse. Si WebGL no está disponible usa el
 * fondo 2D anterior.
 */
const VERT = `
attribute vec2 aPos;
void main() { gl_Position = vec4(aPos, 0.0, 1.0); }
`;

const FRAG = `
precision highp float;
uniform vec2 uRes;
uniform float uDpr;
uniform float uTime;
uniform float uSeed;
uniform vec2 uOffset; // esquina superior izquierda del canvas en la pantalla (px CSS)
uniform vec2 uView;   // tamaño de la ventana (px CSS)
uniform vec3 uBase;
uniform vec3 uNebA;
uniform vec3 uNebB;
uniform vec3 uAurora;
uniform vec3 uStarA;
uniform vec3 uStarB;
uniform float uNebGain;
uniform float uAurGain;

float hash(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}
float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  float a = hash(i);
  float b = hash(i + vec2(1.0, 0.0));
  float c = hash(i + vec2(0.0, 1.0));
  float d = hash(i + vec2(1.0, 1.0));
  return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
}
float fbm(vec2 p) {
  float v = 0.0;
  float a = 0.5;
  mat2 m = mat2(1.6, 1.2, -1.2, 1.6);
  for (int i = 0; i < 5; i++) {
    v += a * noise(p);
    p = m * p;
    a *= 0.5;
  }
  return v;
}

vec3 starLayer(vec2 px, float cell, float thresh, float speed, float size, float bright) {
  vec2 pp = px + vec2(uTime * speed, uTime * speed * 0.12);
  vec2 g = floor(pp / cell);
  vec2 f = pp / cell - g;
  float h = hash(g + uSeed * 37.0);
  if (h < thresh) return vec3(0.0);
  vec2 pos = vec2(0.2 + 0.6 * hash(g + 7.1), 0.2 + 0.6 * hash(g + 13.7));
  float d = length((f - pos) * cell);
  float s = exp(-d * d / (2.0 * size * size));
  float tw = 0.7 + 0.3 * sin(uTime * (0.6 + 1.8 * hash(g + 3.3)) + h * 40.0);
  float m = bright * (0.35 + 0.65 * hash(g + 21.0));
  vec3 tint = mix(uStarA, uStarB, step(0.7, hash(g + 5.0)));
  return tint * s * m * tw;
}

void main() {
  // Coordenadas de PANTALLA, no del canvas: todas las barras y tarjetas
  // muestran el mismo espacio, como ventanas a un único cielo de fondo.
  vec2 enPantalla = vec2(uOffset.x + gl_FragCoord.x / uDpr, uOffset.y + uRes.y / uDpr - gl_FragCoord.y / uDpr);
  vec2 px = vec2(enPantalla.x, uView.y - enPantalla.y);
  vec2 p = px / 650.0;
  float t = uTime;

  // nebulosa: ruido fractal deformado por sí mismo (flujo orgánico)
  vec2 q = vec2(fbm(p + vec2(0.0, t * 0.012)), fbm(p + vec2(5.2, 1.3) - vec2(t * 0.010, 0.0)));
  vec2 r = vec2(
    fbm(p + 3.5 * q + vec2(1.7, 9.2) + t * 0.018),
    fbm(p + 3.5 * q + vec2(8.3, 2.8) - t * 0.014)
  );
  float f = fbm(p + 3.5 * r);
  float dens = smoothstep(0.30, 0.95, f);

  vec3 neb = mix(uNebB, uNebA, clamp(q.x * 1.6, 0.0, 1.0)) * dens * uNebGain;
  neb += uNebA * pow(dens, 3.0) * 0.06;

  // vetas de polvo oscuro
  float dust = fbm(p * 2.2 + r * 2.0 + 10.0);
  neb *= 1.0 - 0.55 * smoothstep(0.5, 0.85, dust);

  vec3 col = uBase + neb;

  // aurora: velo suave que ondula de lado a lado
  vec2 uv = px / uView;
  float centro = 0.55 + 0.22 * sin(uv.x * 2.6 + t * 0.06 + uSeed * 9.0) + 0.18 * (fbm(vec2(uv.x * 3.0 + uSeed * 5.0, t * 0.03)) - 0.5);
  float banda = exp(-pow((uv.y - centro) / 0.16, 2.0));
  float cortinas = 0.45 + 0.55 * fbm(vec2(uv.x * 9.0 - t * 0.05, t * 0.02 + uSeed));
  col += uAurora * banda * cortinas * uAurGain;

  // estrellas con paralaje (lejanas lentas, cercanas más rápidas)
  col += starLayer(px, 40.0, 0.55, 0.8, 0.55, 0.75);
  col += starLayer(px, 90.0, 0.50, 2.0, 0.70, 0.95);
  col += starLayer(px, 200.0, 0.45, 4.0, 0.95, 1.20);

  // dither para evitar bandas en degradados oscuros
  col += (hash(px + fract(uTime)) - 0.5) / 160.0;
  gl_FragColor = vec4(col, 1.0);
}
`;

// Un solo reloj para todos: el espacio se mueve igual en cada barra y tarjeta
const RELOJ = typeof performance !== 'undefined' ? performance.now() : 0;

// `seed` se mantiene por compatibilidad, pero ya no cambia el dibujo:
// todas las superficies muestran el mismo espacio.
// eslint-disable-next-line no-unused-vars
//
// Cada montaje crea SU canvas y al desmontarse libera el contexto WebGL (loseContext).
// El navegador permite pocos contextos a la vez (≈16): si no se liberan, al cambiar de
// enfermedad o de modo se acumulan, el navegador mata los más viejos (barra, tarjetas,
// mapa) y la página queda en blanco. Si igual se pierde el contexto, pasa al fondo 2D.
export default function SpaceGL({ seed = 0 }) {
  const hostRef = useRef(null);
  const [fallback, setFallback] = useState(false);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return undefined;
    const canvas = document.createElement('canvas');
    canvas.className = 'welcome-lake';
    canvas.setAttribute('aria-hidden', 'true');
    host.appendChild(canvas);
    const quitarCanvas = () => canvas.remove();
    const gl = canvas.getContext('webgl', { antialias: false, alpha: false });
    if (!gl) { quitarCanvas(); setFallback(true); return undefined; }
    const liberar = () => { gl.getExtension('WEBGL_lose_context')?.loseContext(); quitarCanvas(); };

    const compile = (type, src) => {
      const s = gl.createShader(type);
      gl.shaderSource(s, src);
      gl.compileShader(s);
      return gl.getShaderParameter(s, gl.COMPILE_STATUS) ? s : null;
    };
    const vs = compile(gl.VERTEX_SHADER, VERT);
    const fs = compile(gl.FRAGMENT_SHADER, FRAG);
    const prog = gl.createProgram();
    if (!vs || !fs) { liberar(); setFallback(true); return undefined; }
    gl.attachShader(prog, vs);
    gl.attachShader(prog, fs);
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) { liberar(); setFallback(true); return undefined; }
    gl.useProgram(prog);

    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(prog, 'aPos');
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);

    const uRes = gl.getUniformLocation(prog, 'uRes');
    const uDpr = gl.getUniformLocation(prog, 'uDpr');
    const uTime = gl.getUniformLocation(prog, 'uTime');
    const uSeed = gl.getUniformLocation(prog, 'uSeed');
    const uOffsetLoc = gl.getUniformLocation(prog, 'uOffset');
    const uViewLoc = gl.getUniformLocation(prog, 'uView');
    const uBaseLoc = gl.getUniformLocation(prog, 'uBase');
    const uNebALoc = gl.getUniformLocation(prog, 'uNebA');
    const uNebBLoc = gl.getUniformLocation(prog, 'uNebB');
    const uAuroraLoc = gl.getUniformLocation(prog, 'uAurora');
    const uStarALoc = gl.getUniformLocation(prog, 'uStarA');
    const uStarBLoc = gl.getUniformLocation(prog, 'uStarB');
    const uNebGainLoc = gl.getUniformLocation(prog, 'uNebGain');
    const uAurGainLoc = gl.getUniformLocation(prog, 'uAurGain');
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    let raf = 0;

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      canvas.width = Math.max(1, Math.round(rect.width * dpr));
      canvas.height = Math.max(1, Math.round(rect.height * dpr));
      gl.viewport(0, 0, canvas.width, canvas.height);
    };

    const draw = (now) => {
      gl.uniform2f(uRes, canvas.width, canvas.height);
      gl.uniform1f(uDpr, dpr);
      const rect = canvas.getBoundingClientRect();
      gl.uniform2f(uOffsetLoc, rect.left, rect.top);
      gl.uniform2f(uViewLoc, window.innerWidth, window.innerHeight);
      gl.uniform1f(uTime, reduceMotion ? 40 : (now - RELOJ) * 0.001 + 40);
      gl.uniform1f(uSeed, 0);
      gl.uniform3fv(uBaseLoc, hexAVec(ESPACIO.base));
      gl.uniform3fv(uNebALoc, hexAVec(ESPACIO.nebulosaA));
      gl.uniform3fv(uNebBLoc, hexAVec(ESPACIO.nebulosaB));
      gl.uniform3fv(uAuroraLoc, hexAVec(ESPACIO.aurora));
      gl.uniform3fv(uStarALoc, hexAVec(ESPACIO.estrellaA));
      gl.uniform3fv(uStarBLoc, hexAVec(ESPACIO.estrellaB));
      gl.uniform1f(uNebGainLoc, ESPACIO.brilloNebulosa);
      gl.uniform1f(uAurGainLoc, ESPACIO.brilloAurora);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      if (!reduceMotion) raf = requestAnimationFrame(draw);
    };

    resize();
    const ro = new ResizeObserver(() => { resize(); if (reduceMotion) draw(performance.now()); });
    ro.observe(canvas);
    // sin animación: redibujar al desplazar la página para que el espacio siga fijo
    const alMover = () => { if (reduceMotion) draw(performance.now()); };
    window.addEventListener('scroll', alMover, true);
    window.addEventListener('resize', alMover);
    raf = requestAnimationFrame(draw);

    // Si el navegador quita el contexto igual, se deja de dibujar y se usa el fondo 2D
    const alPerder = (e) => { e.preventDefault(); cancelAnimationFrame(raf); setFallback(true); };
    canvas.addEventListener('webglcontextlost', alPerder);

    return () => {
      cancelAnimationFrame(raf);
      canvas.removeEventListener('webglcontextlost', alPerder);
      liberar();
      ro.disconnect();
      window.removeEventListener('scroll', alMover, true);
      window.removeEventListener('resize', alMover);
    };
  }, []);

  if (fallback) return <NebulaCanvas clouds={3} density={14000} />;
  // display: contents → el canvas se ubica igual que si estuviera directo en el padre
  return <span ref={hostRef} style={{ display: 'contents' }} aria-hidden="true" />;
}
