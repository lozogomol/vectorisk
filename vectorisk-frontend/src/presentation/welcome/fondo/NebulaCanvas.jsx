import { useEffect, useRef } from 'react';
import { ESPACIO, hexARgb } from './colores';

const [AR, AG, AB] = hexARgb(ESPACIO.aurora);
const [ER, EG, EB] = hexARgb(ESPACIO.estrellaA);

/**
 * Fondo de espacio con los colores de colores.js: nubes de color que flotan
 * y se mezclan muy despacio. Con pocas estrellas suaves. Dibujo nítido a resolución nativa.
 */
const PURPLES = [
  hexARgb(ESPACIO.nebulosaA),
  hexARgb(ESPACIO.nebulosaB),
];

export default function NebulaCanvas({ clouds = 5, density = 24000 }) {
  const canvasRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return undefined;
    const ctx = canvas.getContext('2d');
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let W = 0;
    let H = 0;
    let raf = 0;
    let list = [];
    let stars = [];

    const build = () => {
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      W = rect.width;
      H = rect.height;
      canvas.width = Math.round(W * dpr);
      canvas.height = Math.round(H * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      // pocas estrellas, suaves y discretas
      const n = Math.max(6, Math.round((W * H) / density));
      stars = Array.from({ length: n }, () => ({
        x: Math.random() * W,
        y: Math.random() * H,
        r: 0.5 + Math.random() * 0.9,
        sp: 0.5 + Math.random() * 1.2,
        ph: Math.random() * 6.28,
        v: 0.35 + Math.random() * 0.5,
      }));

      list = Array.from({ length: clouds }, (_, i) => ({
        bx: W * (0.12 + Math.random() * 0.76),
        by: H * (0.2 + Math.random() * 0.6),
        rx: W * (0.28 + Math.random() * 0.22),
        ry: H * (0.55 + Math.random() * 0.45),
        ax: W * (0.04 + Math.random() * 0.06),
        ay: H * (0.05 + Math.random() * 0.1),
        sp: 0.2 + Math.random() * 0.3,
        ph: Math.random() * 6.28,
        c: PURPLES[i % PURPLES.length],
        a: 0.2 + Math.random() * 0.08,
      }));
    };

    const draw = (ms) => {
      const t = reduceMotion ? 5 : ms * 0.0003;

      ctx.globalCompositeOperation = 'source-over';
      const bg = ctx.createLinearGradient(0, 0, W * 0.4, H);
      bg.addColorStop(0, ESPACIO.base);
      bg.addColorStop(0.5, ESPACIO.medio);
      bg.addColorStop(1, ESPACIO.base);
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, W, H);

      ctx.globalCompositeOperation = 'lighter';
      // caída suave tipo gaussiana: sin bordes ni círculos visibles
      const FALL = [1, 0.86, 0.6, 0.34, 0.15, 0.05, 0.01, 0];
      for (const c of list) {
        const x = c.bx + Math.cos(t * c.sp + c.ph) * c.ax;
        const y = c.by + Math.sin(t * c.sp * 0.7 + c.ph) * c.ay;
        ctx.save();
        ctx.translate(x, y);
        ctx.scale(1, c.ry / c.rx);
        const g = ctx.createRadialGradient(0, 0, 0, 0, 0, c.rx);
        FALL.forEach((f, k) => {
          g.addColorStop(k / (FALL.length - 1), `rgba(${c.c[0]},${c.c[1]},${c.c[2]},${c.a * f})`);
        });
        ctx.fillStyle = g;
        ctx.fillRect(-c.rx, -c.rx, c.rx * 2, c.rx * 2);
        ctx.restore();
      }

      for (const st of stars) {
        const tw = 0.6 + 0.4 * Math.sin(t * st.sp * 4 + st.ph);
        const a = st.v * tw;
        const R = st.r * 4;
        const g = ctx.createRadialGradient(st.x, st.y, 0, st.x, st.y, R);
        g.addColorStop(0, `rgba(${ER},${EG},${EB},${a * 0.28})`);
        g.addColorStop(1, `rgba(${AR},${AG},${AB},0)`);
        ctx.fillStyle = g;
        ctx.fillRect(st.x - R, st.y - R, R * 2, R * 2);
        ctx.fillStyle = `rgba(${ER},${EG},${EB},${a})`;
        ctx.beginPath();
        ctx.arc(st.x, st.y, st.r, 0, 6.2832);
        ctx.fill();
      }

      if (!reduceMotion) raf = requestAnimationFrame(draw);
    };

    build();
    draw(0);
    const ro = new ResizeObserver(() => { build(); if (reduceMotion) draw(0); });
    ro.observe(canvas);
    if (!reduceMotion) raf = requestAnimationFrame(draw);

    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
    };
  }, [clouds, density]);

  return <canvas ref={canvasRef} className="welcome-lake" aria-hidden="true" />;
}
