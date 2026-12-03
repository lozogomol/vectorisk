/**
 * ESTILO BLANCO TIPO GOOGLE MAPS para el mapa base (OpenFreeMap "Liberty").
 * No usa servicios de Google: solo vuelve a pintar las capas del mapa con los
 * colores y el aspecto limpio de Google Maps (tierra clara, agua celeste,
 * parques verdes, calles blancas, autopistas amarillas, letras grises).
 *
 * Cada regla: qué capas (por nombre) y qué propiedades cambiar.
 */
const C = {
  tierra: '#FFFFFF',
  urbano: '#F6F7F8',
  verde: '#E4F2DE',
  arena: '#F6EFD9',
  hielo: '#F4F7F9',
  agua: '#C5E3F7',
  hospital: '#F8E3E3',
  escuela: '#F0EDE4',
  calle: '#FFFFFF',
  bordeCalle: '#DADCE0',
  autopista: '#FDE293',
  bordeAutopista: '#F1C34E',
  edificio: '#E8E9ED',
  bordeEdificio: '#D7D9DD',
  limitePais: '#8E9399',
  limiteRegion: '#C3C6CA',
  texto: '#3C4043',
  textoSuave: '#5F6368',
  textoAgua: '#3E79B8',
  halo: '#FFFFFF',
};

const REGLAS = [
  { capas: /^background$/, paint: { 'background-color': C.tierra } },
  { capas: /^natural_earth$/, oculta: true }, // relieve sombreado: Google no lo usa
  { capas: /^building-3d$/, oculta: true },
  { capas: /^landuse_residential$/, paint: { 'fill-color': C.urbano, 'fill-opacity': 1 } },
  { capas: /^park$/, paint: { 'fill-color': C.verde, 'fill-outline-color': C.verde, 'fill-opacity': 0.6 } },
  { capas: /^park_outline$/, oculta: true },
  { capas: /^landcover_(wood|wetland|grass)$/, oculta: true }, // estilo blanco: sin manchas de selva
  { capas: /^landcover_sand$/, paint: { 'fill-color': C.arena } },
  { capas: /^landcover_ice$/, paint: { 'fill-color': C.hielo } },
  { capas: /^landuse_(pitch|track|cemetery)$/, paint: { 'fill-color': C.verde } },
  { capas: /^landuse_hospital$/, paint: { 'fill-color': C.hospital } },
  { capas: /^landuse_school$/, paint: { 'fill-color': C.escuela } },
  { capas: /^water$/, paint: { 'fill-color': C.agua } },
  { capas: /^waterway_(tunnel|river|other)$/, paint: { 'line-color': C.agua } },
  { capas: /^aeroway_/, paint: { 'fill-color': C.urbano }, tipo: 'fill' },
  { capas: /^aeroway_/, paint: { 'line-color': C.calle }, tipo: 'line' },
  // calles: blancas con borde gris; autopistas amarillas con borde dorado
  { capas: /_(motorway|motorway_link)_casing$/, paint: { 'line-color': C.bordeAutopista } },
  { capas: /_(motorway|motorway_link)$/, paint: { 'line-color': C.autopista } },
  { capas: /_casing$/, paint: { 'line-color': C.bordeCalle } },
  { capas: /^(road|bridge|tunnel)_(link|minor|street|service_track|secondary_tertiary|trunk_primary)$/, paint: { 'line-color': C.calle } },
  { capas: /^(road|bridge|tunnel)_path_pedestrian$/, paint: { 'line-color': C.calle } },
  { capas: /rail/, paint: { 'line-color': C.bordeCalle } },
  { capas: /^building$/, paint: { 'fill-color': C.edificio, 'fill-outline-color': C.bordeEdificio } },
  { capas: /^boundary_2$/, paint: { 'line-color': C.limitePais } },
  { capas: /^boundary_disputed$/, paint: { 'line-color': C.limitePais } },
  { capas: /^boundary_3$/, paint: { 'line-color': C.limiteRegion } },
  // letras
  { capas: /^(waterway_line_label|water_name_)/, paint: { 'text-color': C.textoAgua, 'text-halo-color': C.halo } },
  { capas: /^label_(country|city|town|village)/, paint: { 'text-color': C.texto, 'text-halo-color': C.halo } },
  { capas: /^label_(state|other)$/, paint: { 'text-color': C.textoSuave, 'text-halo-color': C.halo } },
  { capas: /^(highway-name|poi_|airport)/, paint: { 'text-color': C.textoSuave, 'text-halo-color': C.halo } },
];

// Nombres en español (Brasil, Perú...) y si no hay, el nombre local
const NOMBRE_ES = ['coalesce', ['get', 'name:es'], ['get', 'name:latin'], ['get', 'name']];
const CAPAS_CON_NOMBRE = /^(label_|water_name_|waterway_line_label)/;

/** Frontera de Bolivia (contorno oficial de OpenStreetMap, la misma fuente del mapa: coincide exacta) */
export function ponerFronteraBolivia(mapa, color, bolivia) {
  if (!bolivia) return; // se llama después de 'style.load', así que ya se pueden agregar capas
  const fuente = mapa.getSource('bolivia');
  if (fuente) { fuente.setData(bolivia); return; }
  mapa.addSource('bolivia', { type: 'geojson', data: bolivia });
  mapa.addLayer({
    id: 'frontera_bolivia',
    type: 'line',
    source: 'bolivia',
    layout: { 'line-join': 'round', 'line-cap': 'round' },
    paint: {
      'line-color': color,
      'line-width': ['interpolate', ['linear'], ['zoom'], 3, 1.5, 6, 2.2, 10, 3],
    },
  }, mapa.getLayer('waterway_line_label') ? 'waterway_line_label' : undefined); // debajo de los nombres
}

/** Aplica el estilo tipo Google a un mapa de MapLibre ya cargado */
export function aplicarEstiloGoogle(mapa) {
  const capas = mapa.getStyle()?.layers || [];
  capas.forEach((capa) => {
    if (capa.type === 'symbol' && CAPAS_CON_NOMBRE.test(capa.id)) {
      try { mapa.setLayoutProperty(capa.id, 'text-field', NOMBRE_ES); } catch { /* capa sin texto */ }
    }
    // la primera regla que coincide manda (las más específicas van primero)
    const regla = REGLAS.find((r) => r.capas.test(capa.id) && (!r.tipo || r.tipo === capa.type));
    if (!regla) return;
    if (regla.oculta) {
      mapa.setLayoutProperty(capa.id, 'visibility', 'none');
      return;
    }
    Object.entries(regla.paint).forEach(([prop, valor]) => {
      if (!prop.startsWith(capa.type === 'symbol' ? 'text-' : capa.type)) return; // solo propiedades válidas para la capa
      try { mapa.setPaintProperty(capa.id, prop, valor); } catch { /* propiedad no aplicable */ }
    });
  });
}
