"""
SERVICIOS EXTERNOS del análisis de Bolivia: ubicación (geocodificación inversa) y clima.

Todos son gratuitos y sin clave de API. Cada dato tiene varias fuentes, en orden, porque los
servidores gratuitos (p. ej. Render) comparten IP con muchas apps y a veces Nominatim las
bloquea u Open-Meteo agota su límite diario:
  - Ubicación: Nominatim (OpenStreetMap) -> Photon (komoot) -> GeoJSON local de departamentos
               (este último no falla nunca, pero solo da país y departamento)
  - Clima:     Open-Meteo -> MET Norway (api.met.no)

Cada error de un servicio externo se registra con logging (servicio, código HTTP y mensaje),
visible en los Logs de Render. Ubicación y clima son independientes: si uno falla el otro
sigue. Nunca se devuelven ceros inventados: lo que falta queda en None ("Sin datos").
"""
import json
import logging
import os
import time
from pathlib import Path

import requests

logger = logging.getLogger(__name__)

TIEMPO_ESPERA = 10   # segundos por petición
REINTENTOS = 1       # reintentos extra si el servicio no responde o da 429/5xx
ESPERA_REINTENTO = 1.5


def _user_agent():
    """Nominatim y MET Norway piden identificar la aplicación y un contacto en el User-Agent.
    El correo de contacto se lee de la variable de entorno NOMINATIM_EMAIL (no va en el código)."""
    email = os.environ.get('NOMINATIM_EMAIL', '').strip()
    contacto = f'contacto: {email}' if email else '+https://vectorisk.onrender.com'
    return f'Vectorisk/1.0 ({contacto})'


class ServicioNoDisponible(Exception):
    """El servicio externo no pudo dar el dato."""


def _pedir_json(nombre, url, params):
    """GET con timeout y un reintento. Exige HTTP 200 y JSON válido; si no, registra el error
    (servicio, código HTTP, mensaje) y lanza ServicioNoDisponible."""
    ultimo = None
    for intento in range(1 + REINTENTOS):
        if intento:
            time.sleep(ESPERA_REINTENTO)
        try:
            r = requests.get(url, params=params, headers={'User-Agent': _user_agent()}, timeout=TIEMPO_ESPERA)
        except requests.RequestException as e:
            ultimo = f'sin respuesta ({type(e).__name__})'
            logger.warning('API externa %s: %s [intento %d]', nombre, ultimo, intento + 1)
            continue
        if r.status_code == 200:
            try:
                return r.json()
            except ValueError:
                ultimo = f'HTTP 200 pero no es JSON: {r.text[:150]!r}'
                logger.warning('API externa %s: %s [intento %d]', nombre, ultimo, intento + 1)
                break  # reintentar no arregla una respuesta que no es JSON
        ultimo = f'HTTP {r.status_code}: {r.text[:150]!r}'
        logger.warning('API externa %s: %s [intento %d]', nombre, ultimo, intento + 1)
        if r.status_code != 429 and r.status_code < 500:
            break  # 4xx (p. ej. 403 bloqueado): reintentar no sirve
    raise ServicioNoDisponible(f'{nombre}: {ultimo}')


def _probar(fuentes, lat, lon, que, estado):
    """Prueba cada fuente en orden y devuelve el primer resultado válido, o None.
    `estado` acumula {servicio: 'ok' | motivo del fallo} para el diagnóstico."""
    for nombre, fuente in fuentes:
        try:
            resultado = fuente(lat, lon)
            estado[nombre] = 'ok'
            return resultado
        except ServicioNoDisponible as e:
            estado[nombre] = str(e).split(': ', 1)[-1][:60]
            logger.warning('%s: %s falló para (%s, %s): %s', que, nombre, lat, lon, e)
        except Exception as e:  # respuesta con forma inesperada, etc.
            estado[nombre] = f'error {type(e).__name__}'
            logger.exception('API externa %s: respuesta inesperada', nombre)
    logger.error('%s: ninguna fuente respondió para (%s, %s): %s', que, lat, lon,
                 {nombre: estado.get(nombre) for nombre, _ in fuentes})
    return None


# ---------------- Ubicación ----------------

def _ubicacion_nominatim(lat, lon):
    params = {'format': 'jsonv2', 'lat': lat, 'lon': lon, 'addressdetails': 1, 'accept-language': 'es'}
    email = os.environ.get('NOMINATIM_EMAIL', '').strip()
    if email:
        params['email'] = email  # Nominatim lo recomienda para uso desde servidores
    datos = _pedir_json('Nominatim', 'https://nominatim.openstreetmap.org/reverse', params)
    a = datos.get('address')
    if not a:
        raise ServicioNoDisponible(f"Nominatim: sin dirección ({datos.get('error', 'respuesta vacía')})")
    return {
        'pais': a.get('country'),
        'departamento': a.get('state'),
        'provincia': a.get('county'),
        'municipio': a.get('city') or a.get('town') or a.get('village') or a.get('municipality'),
        'zona': a.get('suburb') or a.get('neighbourhood') or a.get('hamlet'),
    }


def _ubicacion_photon(lat, lon):
    datos = _pedir_json('Photon', 'https://photon.komoot.io/reverse', {'lat': lat, 'lon': lon})
    features = datos.get('features') or []
    if not features:
        raise ServicioNoDisponible('Photon: sin resultados')
    p = features[0].get('properties', {})
    return {
        'pais': p.get('country'),
        'departamento': p.get('state'),
        'provincia': p.get('county'),
        'municipio': p.get('city') or p.get('town') or p.get('village'),
        'zona': p.get('district') or p.get('locality'),
    }


# GeoJSON de los 9 departamentos (el mismo que usa el frontend), cargado una sola vez
_DEPARTAMENTOS = json.loads(
    (Path(__file__).resolve().parent / 'datos' / 'bolivia-departamentos.json').read_text(encoding='utf-8')
)['features']


def _dentro_anillo(lon, lat, anillo):
    """Punto en polígono (ray casting) para un anillo [[lon, lat], ...]"""
    dentro = False
    j = len(anillo) - 1
    for i in range(len(anillo)):
        xi, yi = anillo[i][0], anillo[i][1]
        xj, yj = anillo[j][0], anillo[j][1]
        if (yi > lat) != (yj > lat) and lon < (xj - xi) * (lat - yi) / (yj - yi) + xi:
            dentro = not dentro
        j = i
    return dentro


def departamento_local(lat, lon):
    """Departamento de Bolivia que contiene el punto, según el GeoJSON local (o None)."""
    for f in _DEPARTAMENTOS:
        g = f['geometry']
        poligonos = [g['coordinates']] if g['type'] == 'Polygon' else g['coordinates']
        for poligono in poligonos:
            exterior, *huecos = poligono
            if _dentro_anillo(lon, lat, exterior) and not any(_dentro_anillo(lon, lat, h) for h in huecos):
                return f['properties'].get('nombre')
    return None


def _ubicacion_local(lat, lon):
    departamento = departamento_local(lat, lon)
    if not departamento:
        raise ServicioNoDisponible('GeoJSON local: el punto no está en ningún departamento')
    return {'pais': 'Bolivia', 'departamento': departamento, 'provincia': None, 'municipio': None, 'zona': None}


def obtener_ubicacion(lat, lon, estado):
    """{pais, departamento, provincia, municipio, zona} o None. Los datos que falten van en None."""
    return _probar([
        ('Nominatim', _ubicacion_nominatim),
        ('Photon', _ubicacion_photon),
        ('GeoJSON local', _ubicacion_local),
    ], lat, lon, 'Ubicación', estado)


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
        motivo = datos.get('reason', 'respuesta incompleta')
        logger.warning('API externa Open-Meteo: HTTP 200 sin datos de clima: %s', motivo)
        raise ServicioNoDisponible(f'Open-Meteo: {motivo}')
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
    viento = detalle.get('wind_speed')
    return {
        'temperatura_actual': detalle['air_temperature'],
        'temperatura_max': max(temperaturas),
        'temperatura_min': min(temperaturas),
        'humedad_relativa': detalle.get('relative_humidity'),
        'precipitacion_acumulada': lluvia,
        'velocidad_viento': round(viento * 3.6, 1) if viento is not None else None,  # m/s -> km/h
        'altitud': coordenadas[2] if len(coordenadas) > 2 else None,
    }


def obtener_clima(lat, lon, estado):
    """{temperatura_actual, temperatura_max, temperatura_min, humedad_relativa,
        precipitacion_acumulada, velocidad_viento, altitud} o None. Los datos que falten van en None."""
    return _probar([
        ('Open-Meteo', _clima_open_meteo),
        ('MET Norway', _clima_met_norway),
    ], lat, lon, 'Clima', estado)
