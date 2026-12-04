"""
SERVICIOS EXTERNOS del análisis de Bolivia: ubicación (geocodificación inversa) y clima.

Todos son gratuitos y sin clave de API. Cada dato tiene un servicio principal y uno de respaldo,
porque los servidores gratuitos (p. ej. Render) comparten IP con muchas apps y a veces
Nominatim las bloquea u Open-Meteo agota su límite diario:
  - Ubicación: Nominatim (OpenStreetMap)  ->  respaldo: Photon (komoot, también OpenStreetMap)
  - Clima:     Open-Meteo                 ->  respaldo: MET Norway (api.met.no)

Si un servicio falla se registra con logging (se ve en los logs de Render) y se prueba el
siguiente. Si fallan todos se lanza ServicioNoDisponible: nunca se devuelven ceros inventados.
"""
import logging

import requests

logger = logging.getLogger(__name__)

# Nominatim y MET Norway piden identificar la aplicación en el User-Agent
USER_AGENT = 'Vectorisk/1.0 (+https://vectorisk.onrender.com)'
TIEMPO_ESPERA = 15  # segundos por petición


class ServicioNoDisponible(Exception):
    """Ningún servicio externo pudo dar el dato."""


def _pedir_json(nombre, url, params):
    """GET que exige HTTP 200 y JSON válido; si no, lanza ServicioNoDisponible con el motivo."""
    try:
        r = requests.get(url, params=params, headers={'User-Agent': USER_AGENT}, timeout=TIEMPO_ESPERA)
    except requests.RequestException as e:
        raise ServicioNoDisponible(f'{nombre}: sin respuesta ({type(e).__name__})') from e
    if r.status_code != 200:
        raise ServicioNoDisponible(f'{nombre}: HTTP {r.status_code} {r.text[:120]!r}')
    try:
        return r.json()
    except ValueError as e:
        raise ServicioNoDisponible(f'{nombre}: la respuesta no es JSON {r.text[:120]!r}') from e


def _probar(fuentes, lat, lon, que):
    """Prueba cada fuente en orden y devuelve el primer resultado válido."""
    errores = []
    for fuente in fuentes:
        try:
            return fuente(lat, lon)
        except ServicioNoDisponible as e:
            logger.warning('%s no disponible para (%s, %s): %s', que, lat, lon, e)
            errores.append(str(e))
    raise ServicioNoDisponible('; '.join(errores))


# ---------------- Ubicación ----------------

def _ubicacion_nominatim(lat, lon):
    datos = _pedir_json('Nominatim', 'https://nominatim.openstreetmap.org/reverse', {
        'format': 'jsonv2', 'lat': lat, 'lon': lon, 'addressdetails': 1, 'accept-language': 'es',
    })
    a = datos.get('address')
    if not a:
        raise ServicioNoDisponible(f"Nominatim: sin dirección ({datos.get('error', 'respuesta vacía')})")
    return {
        'pais': a.get('country', ''),
        'departamento': a.get('state', ''),
        'provincia': a.get('county', ''),
        'municipio': a.get('city') or a.get('town') or a.get('village') or a.get('municipality', ''),
        'zona': a.get('suburb') or a.get('neighbourhood') or a.get('hamlet', ''),
    }


def _ubicacion_photon(lat, lon):
    datos = _pedir_json('Photon', 'https://photon.komoot.io/reverse', {'lat': lat, 'lon': lon})
    features = datos.get('features') or []
    if not features:
        raise ServicioNoDisponible('Photon: sin resultados')
    p = features[0].get('properties', {})
    return {
        'pais': p.get('country', ''),
        'departamento': p.get('state', ''),
        'provincia': p.get('county', ''),
        'municipio': p.get('city') or p.get('town') or p.get('village', ''),
        'zona': p.get('district') or p.get('locality', ''),
    }


def obtener_ubicacion(lat, lon):
    """{pais, departamento, provincia, municipio, zona}"""
    return _probar([_ubicacion_nominatim, _ubicacion_photon], lat, lon, 'Ubicación')


# ---------------- Clima ----------------

def _clima_open_meteo(lat, lon):
    datos = _pedir_json('Open-Meteo', 'https://api.open-meteo.com/v1/forecast', {
        'latitude': lat, 'longitude': lon,
        'current': 'temperature_2m,relative_humidity_2m,precipitation,wind_speed_10m',
        'daily': 'temperature_2m_max,temperature_2m_min', 'timezone': 'auto',
    })
    actual = datos.get('current') or {}
    diario = datos.get('daily') or {}
    if actual.get('temperature_2m') is None or not diario.get('temperature_2m_max'):
        # p. ej. {"error": true, "reason": "Daily API request limit exceeded..."}
        raise ServicioNoDisponible(f"Open-Meteo: sin datos de clima ({datos.get('reason', 'respuesta incompleta')})")
    return {
        'temperatura_actual': actual['temperature_2m'],
        'temperatura_max': diario['temperature_2m_max'][0],
        'temperatura_min': diario['temperature_2m_min'][0],
        'humedad_relativa': actual.get('relative_humidity_2m'),
        'precipitacion_acumulada': actual.get('precipitation'),
        'velocidad_viento': actual.get('wind_speed_10m'),
        'altitud': datos.get('elevation'),
    }


def _clima_met_norway(lat, lon):
    datos = _pedir_json('MET Norway', 'https://api.met.no/weatherapi/locationforecast/2.0/compact', {
        'lat': round(lat, 4), 'lon': round(lon, 4),
    })
    serie = (datos.get('properties') or {}).get('timeseries') or []
    if not serie:
        raise ServicioNoDisponible('MET Norway: sin serie de pronóstico')
    ahora = serie[0]['data']
    detalle = ahora['instant']['details']
    temperaturas = [t['data']['instant']['details']['air_temperature'] for t in serie[:24]]
    lluvia = ((ahora.get('next_1_hours') or {}).get('details') or {}).get('precipitation_amount')
    coordenadas = (datos.get('geometry') or {}).get('coordinates') or []
    return {
        'temperatura_actual': detalle['air_temperature'],
        'temperatura_max': max(temperaturas),
        'temperatura_min': min(temperaturas),
        'humedad_relativa': detalle.get('relative_humidity'),
        'precipitacion_acumulada': lluvia,
        'velocidad_viento': round(detalle['wind_speed'] * 3.6, 1) if detalle.get('wind_speed') is not None else None,  # m/s -> km/h
        'altitud': coordenadas[2] if len(coordenadas) > 2 else None,
    }


def obtener_clima(lat, lon):
    """{temperatura_actual, temperatura_max, temperatura_min, humedad_relativa,
        precipitacion_acumulada, velocidad_viento, altitud}"""
    clima = _probar([_clima_open_meteo, _clima_met_norway], lat, lon, 'Clima')
    if any(v is None for v in clima.values()):
        faltan = [k for k, v in clima.items() if v is None]
        logger.warning('Clima incompleto para (%s, %s): faltan %s', lat, lon, faltan)
        raise ServicioNoDisponible(f'Clima incompleto: faltan {", ".join(faltan)}')
    return clima
