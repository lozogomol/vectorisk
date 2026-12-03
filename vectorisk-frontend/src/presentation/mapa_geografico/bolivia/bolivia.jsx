import { useNavigate, useLocation } from 'react-router-dom';
import { useEffect, useState, useRef } from 'react';

import SharedDashboardBar from '../../../shared/SharedDashboardBar';
import { MapContainer, Marker, useMapEvents, useMap } from 'react-leaflet';
import MapaBase from './MapaBase';
import L from 'leaflet';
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

const isPointInPolygon = (point, polygon) => {
  const [x, y] = point;
  let inside = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const [xi, yi] = polygon[i];
    const [xj, yj] = polygon[j];
    const intersect = ((yi > y) !== (yj > y)) && (x < (xj - xi) * (y - yi) / (yj - yi) + xi);
    if (intersect) inside = !inside;
  }
  return inside;
};

const checkIfInBolivia = (lat, lng, geoJsonData) => {
  const point = [lng, lat];
  let dentro = false;

  geoJsonData.features.forEach(feature => {
    const coords = feature.geometry.coordinates;
    const type = feature.geometry.type;

    if (type === 'Polygon') {
      if (isPointInPolygon(point, coords[0])) dentro = true;
    } else if (type === 'MultiPolygon') {
      coords.forEach(polygon => {
        if (isPointInPolygon(point, polygon[0])) dentro = true;
      });
    }
  });

  return dentro;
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

  const boliviaCenter = [-16.5, -64.5];
  // Se puede recorrer Sudamérica, pero el mapa abre con Bolivia al centro
  const limitesMapa = [[-58, -100], [16, -25]];

  useEffect(() => {
    // Contorno oficial de Bolivia (OpenStreetMap): se dibuja como frontera y sirve para saber si el clic cayó dentro
    const cargar = (archivo, guardar) => fetch(`/data/${archivo}`)
      .then(res => res.json())
      .then(guardar)
      .catch(err => console.error(`No se pudo cargar ${archivo}:`, err));
    cargar('bolivia-pais.json', (geo) => setBoliviaGeoJSON(soloContorno(geo)));

  }, []);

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

        if (boliviaGeoJSON && !checkIfInBolivia(lat, lng, boliviaGeoJSON)) {
          return;
        }

        setZonaSeleccionada(null);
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
    ['DEPARTAMENTO', zonaSeleccionada.departamento || "N/D"],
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
            center={boliviaCenter}
            zoom={5}
            maxBounds={limitesMapa}
            maxBoundsViscosity={1.0}
            minZoom={4}
            maxZoom={18}
            zoomControl={false}
            className="mapa-interactivo"
            style={{ width: '100%', height: '100%' }}
            attributionControl={false}
          >
            {/* Mapa base blanco tipo Google Maps. La frontera de Bolivia la dibuja el
                propio mapa (datos de OpenStreetMap), así coincide exacta con el terreno */}
            <MapaBase bolivia={boliviaGeoJSON} />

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









