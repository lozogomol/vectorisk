import { useNavigate, useLocation } from 'react-router-dom';
import { useEffect, useState, useMemo, useRef } from 'react';

import SharedDashboardBar from '../../../shared/SharedDashboardBar';
import { MapContainer, Marker, GeoJSON, useMapEvents, useMap } from 'react-leaflet';
import booleanPointInPolygon from '@turf/boolean-point-in-polygon';
import MapaBase from './MapaBase';
import L from 'leaflet';
import { MAPA } from '../../welcome/fondo/colores';
import { crearGrilla, calcularSuperficie, idw, nivelDe, formatoValor } from './superficieRiesgo';
import '../../dashboard/Dashboard.css';
import './bolivia.css';
import './bolivia-diseno.css';
import '../../welcome/fondo/fondo.css';
import SpaceGL from '../../welcome/fondo/SpaceGL';
import { Plus, Minus, Menu, Map as MapIcon, ChevronLeft, ChevronRight, Cloud, MapPin, TrendingUp } from 'lucide-react';
import { ICONO } from '../../shared/iconos';
import { API_URL } from '../../../shared/config';

const radarMarker = new L.divIcon({
  className: 'radar-marker-wrapper',
  html: `<div class="radar-core"></div><div class="radar-pulse"></div>`,
  iconSize: [30, 30],
  iconAnchor: [15, 15]
});



const DEPARTAMENTOS = [
  { id: 'cochabamba', nombre: 'Cochabamba', lat: -17.39, lng: -66.16 },
  { id: 'chuquisaca', nombre: 'Chuquisaca', lat: -19.03, lng: -65.26 },
  { id: 'santa-cruz', nombre: 'Santa Cruz', lat: -17.78, lng: -63.18 },
  { id: 'potosi', nombre: 'Potosí', lat: -19.59, lng: -65.75 },
  { id: 'tarija', nombre: 'Tarija', lat: -21.53, lng: -64.73 },
  { id: 'oruro', nombre: 'Oruro', lat: -17.98, lng: -67.11 },
  { id: 'pando', nombre: 'Pando', lat: -11.02, lng: -68.77 },
  { id: 'la-paz', nombre: 'La Paz', lat: -16.5, lng: -68.15 },
  { id: 'beni', nombre: 'Beni', lat: -14.83, lng: -64.9 },
];

const ZOOM_FOCUS = 9;

// Solo el contorno exterior del país: sin los huecos (lago Poopó, salar de Coipasa)
// ni las islitas sueltas; se queda con la forma principal (la de más puntos)
const soloContorno = (geo) => ({
  ...geo,
  features: geo.features.map((f) => {
    const polis = f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates;
    const principal = polis.reduce((a, b) => (b[0].length > a[0].length ? b : a));
    return { ...f, geometry: { type: 'Polygon', coordinates: [principal[0]] } };
  }),
});

const stopPropagation = (e) => {
  e.stopPropagation();
};

// ---- Encuadre: el mapa queda limitado a Bolivia ----
// Rectángulo que contiene a Bolivia (sur-oeste, nor-este)
const LIMITES_BOLIVIA = L.latLngBounds([-22.92, -69.65], [-9.66, -57.45]);
// Hasta dónde se puede arrastrar: Bolivia más ~3° alrededor para ver a los países vecinos
const MARGEN_VECINOS = 3;
const LIMITES_ARRASTRE = L.latLngBounds(
  [LIMITES_BOLIVIA.getSouth() - MARGEN_VECINOS, LIMITES_BOLIVIA.getWest() - MARGEN_VECINOS],
  [LIMITES_BOLIVIA.getNorth() + MARGEN_VECINOS, LIMITES_BOLIVIA.getEast() + MARGEN_VECINOS],
);
// Zona que cubre la grilla de la superficie de riesgo [oeste, sur, este, norte] (un poco más que Bolivia)
const LIMITES_GRILLA = [-69.9, -23.2, -57.2, -9.4];
// Margen al encuadrar: abajo se deja sitio para la barra de información (2 x 12mm + márgenes)
const MARGEN_ARRIBA_IZQ = L.point(16, 16);
const MARGEN_ABAJO_DER = L.point(16, 110);
const ZOOM_MAXIMO = 14;

/** ¿El punto está dentro del contorno de Bolivia? */
const dentroDeBolivia = (lat, lng, contorno) =>
  !!contorno && contorno.features.some((f) => booleanPointInPolygon([lng, lat], f));

// ---- Valor de riesgo de cada zona (0 a 1): es lo que se interpola en la superficie ----
// El backend marca ALTO si encontró algún vector y BAJO si no; el número de vectores
// encontrados (de los 19 que evalúa el modelo) gradúa la intensidad.
const TOTAL_VECTORES = 19;
const PESO_BASE = { BAJO: 0.08, MEDIO: 0.3, ALTO: 0.3, CRITICO: 0.6 };
const pesoRiesgo = (zona) => {
  const vectores = !zona.vector || zona.vector === 'Ninguno' ? 0 : zona.vector.split(', ').length;
  const base = PESO_BASE[(zona.nivel_riesgo_reproduccion || 'BAJO').toUpperCase()] ?? PESO_BASE.BAJO;
  if (vectores === 0) return base;
  return Math.min(1, base + (1 - base) * (vectores / TOTAL_VECTORES));
};

/** Al cargar (y al cambiar el tamaño de la pantalla) encuadra Bolivia y no deja alejarse más */
const AjusteBolivia = () => {
  const map = useMap();
  useEffect(() => {
    const zoomBolivia = () =>
      map.getBoundsZoom(LIMITES_BOLIVIA, false, MARGEN_ARRIBA_IZQ.add(MARGEN_ABAJO_DER));
    map.setMinZoom(zoomBolivia());
    map.fitBounds(LIMITES_BOLIVIA, { paddingTopLeft: MARGEN_ARRIBA_IZQ, paddingBottomRight: MARGEN_ABAJO_DER, animate: false });
    const alCambiarTamano = () => map.setMinZoom(zoomBolivia());
    map.on('resize', alCambiarTamano);
    return () => map.off('resize', alCambiarTamano);
  }, [map]);
  return null;
};

// ---- Departamentos: capa invisible que se resalta al pasar el mouse y muestra nombre + valor promedio ----
const ESTILO_DEP = { stroke: false, fill: true, fillColor: MAPA.resaltado, fillOpacity: 0 };
const ESTILO_DEP_RESALTADO = { stroke: true, color: MAPA.resaltado, weight: 2.5, opacity: 0.95, fillOpacity: 0.16 };

/** `promediosRef.current`: { nombre: valor promedio } (se lee al abrir el tooltip) */
const crearAlCrearDepartamento = (promediosRef) => (feature, capa) => {
  const nombre = String(feature.properties?.nombre || '');
  capa.bindTooltip(() => {
    const v = promediosRef.current?.[nombre];
    const texto = v === null || v === undefined ? 'SIN DATOS' : `${formatoValor(v)} · ${nivelDe(v)}`;
    return `${nombre.toUpperCase()}<br><span class="tooltip-dep-valor">PROMEDIO ${texto}</span>`;
  }, {
    sticky: true,
    direction: 'top',
    offset: [0, -10],
    className: 'tooltip-departamento',
  });
  capa.on({
    mouseover: () => capa.setStyle(ESTILO_DEP_RESALTADO),
    mouseout: () => capa.setStyle({ ...ESTILO_DEP, stroke: false }),
  });
};

const MapRecenter = ({ center, zoom }) => {
  const map = useMap();
  useEffect(() => {
    if (!center) return;
    const z = (zoom !== null && zoom !== undefined) ? zoom : map.getZoom();
    map.setView(center, z, { animate: true });
  }, [center, zoom, map]);
  return null;
};

const MapGrabber = ({ setMapInstance }) => {
  const map = useMap();
  useEffect(() => { setMapInstance(map); }, [map, setMapInstance]);
  return null;
};

const formatearEnfermedad = (vectorStr) => {
  if (!vectorStr || vectorStr === "Ninguno" || vectorStr === "NINGÚN VECTOR") return "NINGUNA ENFERMEDAD";
  const v = vectorStr.toLowerCase();
  if (v.includes('triatoma') || v.includes('panstrongylus') || v.includes('rhodnius')) return 'CHAGAS';
  if (v.includes('anopheles')) return 'MALARIA';
  if (v.includes('aedes')) return 'DENGUE - ZIKA';
  if (v.includes('lutzomyia')) return 'LEISHMANIASIS';
  if (v.includes('haemagogus') || v.includes('sabethes')) return 'FIEBRE AMARILLA';
  if (v.includes('culex')) return 'ENCEFALITIS - NILO';
  if (v.includes('mansonia') || v.includes('culicoides')) return 'OROPOUCHE';
  if (v.includes('xenopsylla')) return 'PESTE - TIFUS';
  if (v.includes('amblyomma')) return 'FIEBRE MANCHADA';
  if (v.includes('rhipicephalus')) return 'EHRLICHIOSIS';
  return 'NINGUNA ENFERMEDAD';
};

export default function Bolivia() {
  const navigate = useNavigate();
  const [zonaSeleccionada, setZonaSeleccionada] = useState(null);
  const [boliviaGeoJSON, setBoliviaGeoJSON] = useState(null);
  const [panelAbierto, setPanelAbierto] = useState(true);
  const [panelDeptAbierto, setPanelDeptAbierto] = useState(false);
const [vistaActual, setVistaActual] = useState('geografia');
  const [cargando, setCargando] = useState(false);
  const [targetCenter, setTargetCenter] = useState(null);
  const [targetZoom, setTargetZoom] = useState(null);
  
  const [indiceVector, setIndiceVector] = useState(0);
  const [mapInstance, setMapInstance] = useState(null);

  const [departamentosGeo, setDepartamentosGeo] = useState(null);
  const [zonasAnalizadas, setZonasAnalizadas] = useState([]);
  const [verPuntos, setVerPuntos] = useState(false); // puntos originales de los datos
  const [puntoClic, setPuntoClic] = useState(null);   // { lat, lng } del último clic

  useEffect(() => {
    // Contorno oficial de Bolivia (OpenStreetMap): frontera, recorte de la superficie y prueba de si el clic cayó dentro.
    // Los archivos están en public/data, así funcionan en Render sin servicios externos.
    const cargar = (archivo, guardar) => fetch(`/data/${archivo}`)
      .then(res => res.json())
      .then(guardar)
      .catch(err => console.error(`No se pudo cargar ${archivo}:`, err));
    cargar('bolivia-pais.json', (geo) => setBoliviaGeoJSON(soloContorno(geo)));
    cargar('bolivia-departamentos.json', setDepartamentosGeo);

    // Zonas ya analizadas (GET del backend): alimentan la superficie de riesgo
    fetch(`${API_URL}/bolivia/bolivia/`)
      .then(res => (res.ok ? res.json() : []))
      .then(datos => setZonasAnalizadas(Array.isArray(datos) ? datos : []))
      .catch(err => console.error('No se pudieron cargar las zonas analizadas:', err));
  }, []);

  // Datos de riesgo: solo las zonas que caen dentro de Bolivia, con su valor (0 a 1)
  const puntosRiesgo = useMemo(() => ({
    type: 'FeatureCollection',
    features: !boliviaGeoJSON ? [] : zonasAnalizadas
      .filter(z => Number.isFinite(Number(z.latitud)) && Number.isFinite(Number(z.longitud)))
      .filter(z => dentroDeBolivia(Number(z.latitud), Number(z.longitud), boliviaGeoJSON))
      .map(z => ({
        type: 'Feature',
        properties: { peso: pesoRiesgo(z) },
        geometry: { type: 'Point', coordinates: [Number(z.longitud), Number(z.latitud)] },
      })),
  }), [zonasAnalizadas, boliviaGeoJSON]);

  // ---- Superficie continua de riesgo (IDW sobre una grilla, ver superficieRiesgo.js) ----
  const datosIdw = useMemo(() => puntosRiesgo.features.map((f) => ({
    lng: f.geometry.coordinates[0], lat: f.geometry.coordinates[1], valor: f.properties.peso,
  })), [puntosRiesgo]);
  const grilla = useMemo(
    () => (departamentosGeo ? crearGrilla(LIMITES_GRILLA, departamentosGeo) : null),
    [departamentosGeo],
  );
  const superficie = useMemo(
    () => (grilla && boliviaGeoJSON ? calcularSuperficie(grilla, datosIdw, boliviaGeoJSON, departamentosGeo.features.length) : null),
    [grilla, datosIdw, boliviaGeoJSON, departamentosGeo],
  );
  // Promedio por departamento (para el tooltip)
  const promediosRef = useRef({});
  promediosRef.current = Object.fromEntries((departamentosGeo?.features || []).map((f, i) =>
    [String(f.properties?.nombre || ''), superficie?.promedios[i] ?? null]));
  const alCrearDepartamento = useMemo(() => crearAlCrearDepartamento(promediosRef), []);

  // Lo que se muestra del punto clicado: departamento, valor interpolado y nivel
  const infoClic = useMemo(() => {
    if (!puntoClic) return null;
    const dep = departamentosGeo?.features.find((f) => booleanPointInPolygon([puntoClic.lng, puntoClic.lat], f));
    const valor = idw(puntoClic.lat, puntoClic.lng, datosIdw);
    return {
      departamento: dep ? String(dep.properties?.nombre || '') : null,
      valor: valor === null ? 'SIN DATOS' : formatoValor(valor),
      nivel: valor === null ? 'SIN DATOS' : nivelDe(valor),
    };
  }, [puntoClic, departamentosGeo, datosIdw]);

  const toggleInfoPanel = () => {
    setPanelAbierto((prev) => {
      const next = !prev;
      if (next) setPanelDeptAbierto(false);
      return next;
    });
  };

  const toggleDeptPanel = () => {
    setPanelDeptAbierto((prev) => {
      const next = !prev;
      if (next) setPanelAbierto(false);
      return next;
    });
  };

  const seleccionarDepartamento = (dep) => {
    setTargetCenter([dep.lat, dep.lng]);
    setTargetZoom(ZOOM_FOCUS);
    setPanelDeptAbierto(false);
  };

  const ClickHandler = () => {
    useMapEvents({
      click: async (e) => {
        const { lat, lng } = e.latlng;

        // Fuera de Bolivia (o si el contorno aún no cargó) el clic no hace nada
        if (!dentroDeBolivia(lat, lng, boliviaGeoJSON)) {
          return;
        }

        setZonaSeleccionada(null);
        setPuntoClic({ lat, lng });
        setVistaActual('geografia');
        setPanelDeptAbierto(false);
        setPanelAbierto(true);
        setCargando(true);
        setTargetCenter([lat, lng]);
        setTargetZoom(ZOOM_FOCUS);
        setIndiceVector(0); 

        try {
          // AQUI ESTA LA CORRECCIÓN MÁGICA: bolivia/bolivia/
          const response = await fetch(`${API_URL}/bolivia/bolivia/`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              latitud: lat,
              longitud: lng
            })
          });

          if (response.ok) {
            const nuevaZona = await response.json();
            setZonaSeleccionada(nuevaZona);
            setZonasAnalizadas(prev => [...prev, nuevaZona]); // el calor se actualiza al instante
          }
        } catch (error) {
          console.error("Error al registrar la zona:", error);
        } finally {
          setCargando(false);
        }
      }
    });
    return null;
  };

  const vectoresLista = zonaSeleccionada && zonaSeleccionada.vector !== "Ninguno" 
    ? zonaSeleccionada.vector.split(', ') 
    : [];
  const hayMultiplesVectores = vectoresLista.length > 1;
  const vectorActual = vectoresLista.length > 0 ? vectoresLista[indiceVector] : "NINGÚN VECTOR";
  const enfermedadActual = formatearEnfermedad(vectorActual);

  // Datos de la barra de información (título, valor) según la vista
  const num1 = (v) => (v !== null && v !== undefined ? Number(v).toFixed(1) : "0.0");
  const datosInfo = !zonaSeleccionada ? [] : vistaActual === 'geografia' ? [
    ['PAÍS', zonaSeleccionada.pais || "N/D"],
    ['DEPARTAMENTO', infoClic?.departamento || zonaSeleccionada.departamento || "N/D"],
    ['RIESGO', infoClic?.valor || "N/D"],
    ['NIVEL', infoClic?.nivel || "N/D"],
    ['PROVINCIA', zonaSeleccionada.provincia || "N/D"],
    ['MUNICIPIO', zonaSeleccionada.municipio || "N/D"],
    ['ZONA', zonaSeleccionada.zona || "N/D"],
    ['LATITUD', Number(zonaSeleccionada.latitud).toFixed(4)],
    ['LONGITUD', Number(zonaSeleccionada.longitud).toFixed(4)],
  ] : vistaActual === 'clima' ? [
    ['TEMPERATURA', `${zonaSeleccionada.temperatura_actual} °C`],
    ['HUMEDAD', `${zonaSeleccionada.humedad_relativa}%`],
    ['LLUVIA', `${num1(zonaSeleccionada.precipitacion_acumulada)} mm`],
    ['VIENTO', `${num1(zonaSeleccionada.velocidad_viento)} km/h`],
    ['ALTITUD', `${zonaSeleccionada.altitud} m`],
  ] : [
    ['PRESUNTO VECTOR', vectorActual.toUpperCase()],
    ['PRESUNTA ENFERMEDAD', enfermedadActual.toUpperCase()],
    ['PRESUNTA PRESENCIA', vectorActual === "NINGÚN VECTOR" ? "NINGUNA PRESENCIA" : (zonaSeleccionada.nivel_riesgo_reproduccion ? zonaSeleccionada.nivel_riesgo_reproduccion.toUpperCase() : "NINGUNA PRESENCIA")],
  ];

  // Botones: con 4 van 2 arriba y 2 abajo; con 2, uno arriba y otro abajo
  const hayVec = !!zonaSeleccionada && vistaActual === 'analisis' && hayMultiplesVectores;
  const btnAnterior = (
    <button key="prev" className="rect-btn horiz-btn" title="Vector anterior"
      onClick={() => setIndiceVector(p => p > 0 ? p - 1 : vectoresLista.length - 1)}>
      <ChevronLeft strokeWidth={ICONO.strokeWidth} size={ICONO.size} />
    </button>
  );
  const btnSiguiente = (
    <button key="next" className="rect-btn horiz-btn" title="Siguiente vector"
      onClick={() => setIndiceVector(p => p < vectoresLista.length - 1 ? p + 1 : 0)}>
      <ChevronRight strokeWidth={ICONO.strokeWidth} size={ICONO.size} />
    </button>
  );
  const btnVista = (
    <button key="vista" className="rect-btn horiz-btn"
      title={vistaActual === 'geografia' ? "Ver Datos Climáticos" : "Ver Información Geográfica"}
      onClick={() => setVistaActual(vistaActual === 'geografia' ? 'clima' : 'geografia')}>
      {vistaActual === 'geografia'
        ? <Cloud strokeWidth={ICONO.strokeWidth} size={ICONO.size} />
        : <MapPin strokeWidth={ICONO.strokeWidth} size={ICONO.size} />}
    </button>
  );
  const btnAnalisis = (
    <button key="analisis" className="rect-btn horiz-btn" title="Ver Análisis de Riesgo"
      onClick={() => setVistaActual('analisis')}>
      <TrendingUp strokeWidth={ICONO.strokeWidth} size={ICONO.size} />
    </button>
  );
  const botonesArriba = hayVec ? [btnAnterior, btnSiguiente] : [btnVista];
  const botonesAbajo = hayVec ? [btnVista, btnAnalisis] : [btnAnalisis];

  return (
    <div className="dashboard-page">
      <SharedDashboardBar />

      <main className="dashboard-content">
        <div className="dashboard-frame" style={{ padding: 0, position: 'relative', overflow: 'hidden' }}>

          <MapContainer
            bounds={LIMITES_BOLIVIA}
            boundsOptions={{ paddingTopLeft: MARGEN_ARRIBA_IZQ, paddingBottomRight: MARGEN_ABAJO_DER }}
            maxBounds={LIMITES_ARRASTRE}
            maxBoundsViscosity={1.0}
            minZoom={4}
            maxZoom={ZOOM_MAXIMO}
            zoomSnap={0.25}
            zoomControl={false}
            className="mapa-interactivo"
            style={{ width: '100%', height: '100%' }}
            attributionControl={false}
          >
            {/* Mapa base gris claro con los países vecinos. Encima: superficie de riesgo
                (calor/frío) recortada a Bolivia, puntos de datos, departamentos y frontera */}
            <MapaBase
              contorno={boliviaGeoJSON}
              departamentos={departamentosGeo}
              superficie={superficie}
              puntos={puntosRiesgo}
              verPuntos={verPuntos}
            />

            {/* Resalta el departamento bajo el mouse y muestra su nombre */}
            {departamentosGeo && (
              <GeoJSON data={departamentosGeo} style={() => ESTILO_DEP} onEachFeature={alCrearDepartamento} />
            )}

            <AjusteBolivia />
            <MapGrabber setMapInstance={setMapInstance} />
            <ClickHandler />
            <MapRecenter center={targetCenter} zoom={targetZoom} />

            {zonaSeleccionada && (
              <Marker position={[zonaSeleccionada.latitud, zonaSeleccionada.longitud]} icon={radarMarker} />
            )}
          </MapContainer>

          {mapInstance && (
            <>
              {/* Controles de Zoom (Izquierda) */}
              <div className="map-btn-group" style={{ position: 'absolute', top: '6px', left: '6px', zIndex: 9999 }}>
                <SpaceGL seed={0.52} />
                <button className="rect-btn" onClick={() => mapInstance.zoomIn()}>
                  <Plus strokeWidth={ICONO.strokeWidth} size={ICONO.size} />
                </button>
                <button className="rect-btn" onClick={() => mapInstance.zoomOut()}>
                  <Minus strokeWidth={ICONO.strokeWidth} size={ICONO.size} />
                </button>
              </div>

              {/* Controles de Info (Derecha) */}
              <div className="map-btn-group" style={{ position: 'absolute', top: '6px', right: '6px', zIndex: 9999 }}>
                <SpaceGL seed={0.67} />
                <button className="rect-btn" onClick={(e) => { stopPropagation(e); toggleInfoPanel(); }}>
                  <Menu strokeWidth={ICONO.strokeWidth} size={ICONO.size} />
                </button>
                <button className="rect-btn" onClick={(e) => { stopPropagation(e); toggleDeptPanel(); }}>
                  <MapIcon strokeWidth={ICONO.strokeWidth} size={ICONO.size} />
                </button>
              </div>

              {/* Leyenda del riesgo + interruptor de los puntos de datos (debajo del zoom) */}
              <div
                className="mapa-leyenda"
                onPointerDown={stopPropagation}
                onClick={stopPropagation}
                onDoubleClick={stopPropagation}
              >
                <SpaceGL seed={0.44} />
                <div className="leyenda-modos">
                  <button
                    type="button"
                    role="switch"
                    aria-checked={verPuntos}
                    className={`leyenda-modo ${verPuntos ? 'activo' : ''}`}
                    onClick={() => setVerPuntos((v) => !v)}
                  >
                    {verPuntos ? 'OCULTAR PUNTOS DE DATOS' : 'MOSTRAR PUNTOS DE DATOS'}
                  </button>
                </div>
                <div className="leyenda-escala">
                  {puntosRiesgo.features.length === 0 ? (
                    <span className="leyenda-vacia">SIN ZONAS ANALIZADAS</span>
                  ) : (
                    <>
                      <span>BAJO</span>
                      <i className="leyenda-degradado" aria-hidden="true" />
                      <span>ALTO</span>
                    </>
                  )}
                </div>
              </div>
            </>
          )}
          

          <div
            className={`bottom-info-bar-20mm ${panelAbierto ? 'open' : 'closed'}`}
            onPointerDown={stopPropagation}
            onClick={stopPropagation}
            onDoubleClick={stopPropagation}
          >
            {!zonaSeleccionada ? (
              <div className="bolivia-barra">
                <SpaceGL seed={0.37} />
                <span className="panel-placeholder-msg">
                  {cargando ? "ESCANEANDO ZONA Y EVALUANDO RIESGO..." : "HAZ CLIC EN UN PUNTO DEL MAPA PARA VER LA INFORMACIÓN"}
                </span>
              </div>
            ) : (
              <>
                {/* Barra 1: títulos (dorado) + botones de arriba */}
                <div className="bolivia-barra">
                  <SpaceGL seed={0.37} />
                  <div className="bolivia-fila">
                    {datosInfo.map(([titulo, valor]) => (
                      <span key={titulo} className="bolivia-celda bolivia-titulo">
                        <span>{titulo}</span>
                        {/* invisible: hace que la columna mida igual que su valor de abajo */}
                        <span className="bolivia-fantasma" aria-hidden="true">{valor}</span>
                      </span>
                    ))}
                  </div>
                  <div className="bolivia-botones">{botonesArriba}</div>
                </div>

                {/* Barra 2: valores (blanco) + botones de abajo */}
                <div className="bolivia-barra">
                  <SpaceGL seed={0.82} />
                  <div className="bolivia-fila">
                    {datosInfo.map(([titulo, valor]) => (
                      <strong key={titulo} className="bolivia-celda bolivia-valor" title={String(valor)}>
                        <span>{valor}</span>
                        <span className="bolivia-fantasma" aria-hidden="true">{titulo}</span>
                      </strong>
                    ))}
                  </div>
                  <div className="bolivia-botones">{botonesAbajo}</div>
                </div>
              </>
            )}
          </div>

          <div
            className={`departamentos-dropdown ${panelDeptAbierto ? 'open' : 'closed'}`}
            onPointerDown={stopPropagation}
            onClick={stopPropagation}
            onDoubleClick={stopPropagation}
          >
            <SpaceGL seed={0.82} />
            {DEPARTAMENTOS.map((dep) => (
              <button
                key={dep.id}
                type="button"
                className="dep-item"
                onClick={() => seleccionarDepartamento(dep)}
              >
                {dep.nombre}
              </button>
            ))}
          </div>

        </div>
      </main>
    </div>
  );
}









