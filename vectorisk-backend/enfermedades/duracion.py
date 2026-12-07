"""Duración de una fase en DÍAS: "7", "7 – 14" o "AÑOS" (columna DÍAS de /explorar-enfermedades).

a_dias(texto) acepta lo que escribe el usuario ("7", "7-14", "7 a 14", "años") y también los textos
anteriores con unidades ("1–2 SEMANAS", "≈ 2 MESES", "24–48 HORAS", "AÑOS A DÉCADAS").
Devuelve el texto normalizado o None si no se entiende.
"""
import re
import unicodedata

GUION = ' – '
_UNIDADES = [(r'HORA', 1 / 24), (r'SEMANA', 7), (r'MES', 30), (r'DIA', 1)]
# Sin números: rango típico de la unidad
_TIPICOS = {'DIAS': (1, 7), 'SEMANAS': (7, 30), 'MESES': (30, 365), 'SEMANAS A MESES': (14, 180)}


def _sin_tildes(texto):
    texto = unicodedata.normalize('NFD', str(texto or ''))
    return ''.join(c for c in texto if unicodedata.category(c) != 'Mn').upper().strip()


def _formato(bajo, alto):
    bajo, alto = max(1, round(bajo)), max(1, round(alto))
    return str(bajo) if bajo == alto else f'{bajo}{GUION}{alto}'


def a_dias(texto):
    t = _sin_tildes(texto)
    if not t:
        return None
    if 'ANO' in t or 'DECADA' in t:
        return 'AÑOS'
    numeros = [float(n.replace(',', '.')) for n in re.findall(r'\d+(?:[.,]\d+)?', t)]
    resto = re.sub(r'[\d.,\s\-–—≈~A]+', '', t)
    if numeros and not resto:  # solo números: "7", "7-14", "7 a 14"
        return _formato(min(numeros[:2]), max(numeros[:2]))
    factor = next((f for patron, f in _UNIDADES if re.search(patron, t)), None)
    if factor is None:
        return None
    if numeros:
        return _formato(min(numeros[:2]) * factor, max(numeros[:2]) * factor)
    bajo, alto = _TIPICOS.get(re.sub(r'\s+', ' ', t), (factor, factor * 4))
    return _formato(bajo, alto)


def dias_promedio(dias):
    """Días aproximados para el ancho del tramo en la línea de tiempo."""
    if dias == 'AÑOS':
        return 3650
    numeros = [float(n) for n in re.findall(r'\d+', str(dias or ''))]
    return round(sum(numeros) / len(numeros), 2) if numeros else 1
