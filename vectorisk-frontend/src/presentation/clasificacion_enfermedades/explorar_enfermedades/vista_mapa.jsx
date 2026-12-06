import { useEffect, useMemo, useState } from 'react';

import Spinner from '../../../shared/Spinner';
import { MAPA } from '../../welcome/fondo/colores';

const URL_DEPARTAMENTOS = `${import.meta.env.BASE_URL}data/bolivia-departamentos.json`;
const ANCHO = 600;
const ALTO = 640;
const MARGEN = 20;

// Misma escala de calor del mapa principal (colores.js): endémico = el más caliente
export const COLOR_NIVEL = {
  endemico: MAPA.calor[4],
  presencia: MAPA.calor[3],
};
export const NOMBRE_NIVEL = { endemico: 'ENDÉMICO', presencia: 'PRESENCIA', 'sin-registro': 'SIN REGISTRO' };

const normalizar = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').trim();

// El GeoJSON se descarga una sola vez y se comparte entre enfermedades
let geojsonPromesa = null;
const cargarDepartamentos = () => {
  if (!geojsonPromesa) {
    geojsonPromesa = fetch(URL_DEPARTAMENTOS)
      .then((r) => { if (!r.ok) throw new Error(`HTTP ${r.status}`); return r.json(); })
      .catch((e) => { geojsonPromesa = null; throw e; });
  }
  return geojsonPromesa;
};

// Proyección equirectangular corregida por la latitud media, ajustada al viewBox
function construirTrazos(geojson) {
  const anillos = (g) => (g.type === 'Polygon' ? g.coordinates : g.type === 'MultiPolygon' ? g.coordinates.flat() : []);
  let minX = Infinity; let maxX = -Infinity; let minY = Infinity; let maxY = -Infinity;
  geojson.features.forEach((f) => anillos(f.geometry).forEach((anillo) => anillo.forEach(([lon, lat]) => {
    minX = Math.min(minX, lon); maxX = Math.max(maxX, lon); minY = Math.min(minY, lat); maxY = Math.max(maxY, lat);
  })));
  const k = Math.cos((((minY + maxY) / 2) * Math.PI) / 180);
  const escala = Math.min((ANCHO - 2 * MARGEN) / ((maxX - minX) * k), (ALTO - 2 * MARGEN) / (maxY - minY));
  const dx = (ANCHO - (maxX - minX) * k * escala) / 2;
  const dy = (ALTO - (maxY - minY) * escala) / 2;
  const proyectar = ([lon, lat]) => `${((lon - minX) * k * escala + dx).toFixed(1)},${((maxY - lat) * escala + dy).toFixed(1)}`;
  return geojson.features.map((f) => ({
    nombre: f.properties.nombre,
    d: anillos(f.geometry).map((anillo) => `M${anillo.map(proyectar).join('L')}Z`).join(''),
  }));
}

/**
 * Vista B: mini mapa fijo de Bolivia (9 departamentos, sin mapa base ni zoom).
 * Colorea según el nivel de la enfermedad en cada departamento; clic → onSeleccionar(nombre).
 */
export default function VistaMapa({ departamentos, seleccion, onSeleccionar }) {
  const [geojson, setGeojson] = useState(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    let vivo = true;
    cargarDepartamentos().then((g) => vivo && setGeojson(g)).catch(() => vivo && setError(true));
    return () => { vivo = false; };
  }, []);

  const trazos = useMemo(() => (geojson ? construirTrazos(geojson) : []), [geojson]);
  const nivelDe = (nombre) => {
    const clave = Object.keys(departamentos || {}).find((d) => normalizar(d) === normalizar(nombre));
    return clave ? departamentos[clave].nivel : 'sin-registro';
  };

  if (error) return null;
  if (!geojson) return <Spinner capa />;

  return (
    <svg className="exe-vista exe-mapa" viewBox={`0 0 ${ANCHO} ${ALTO}`} role="group" aria-label="Mapa de Bolivia por departamento">
      {/* El departamento elegido va al final para que su borde dorado quede encima */}
      {[...trazos].sort((a, b) => (normalizar(a.nombre) === normalizar(seleccion)) - (normalizar(b.nombre) === normalizar(seleccion))).map((t) => {
        const nivel = nivelDe(t.nombre);
        const elegido = normalizar(seleccion) === normalizar(t.nombre);
        return (
          <path
            key={t.nombre}
            d={t.d}
            className={`exe-depto is-${nivel}${elegido ? ' is-seleccionado' : ''}`}
            style={COLOR_NIVEL[nivel] ? { fill: COLOR_NIVEL[nivel] } : undefined}
            role="button"
            tabIndex={0}
            aria-label={t.nombre}
            aria-pressed={elegido}
            onClick={() => onSeleccionar(t.nombre)}
            onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onSeleccionar(t.nombre); } }}
          />
        );
      })}
    </svg>
  );
}
