"""
RELACIÓN ENFERMEDAD ↔ VECTOR, igual desde los dos ABM.

- /explorar-enfermedades guarda la relación en EnfermedadVector (enfermedad + vector).
- /explorar-vectores guarda en cada vector el texto "enfermedades" (una por línea) y, en
  paralelo, "tipo_enfermedad" (el tipo de cada una, en el mismo orden).

Cada vez que uno de los dos lados cambia, se actualiza el otro:
- sincronizar_desde_enfermedad: al crear, editar o eliminar una enfermedad.
- sincronizar_desde_vector: al crear o editar un vector.
Las enfermedades del texto que no están en el catálogo quedan como texto (no se tocan).

Las funciones reciben las clases de los modelos para poder usarse también en migraciones.
"""
import re
import unicodedata

TIPO_TEXTO = {'VIRAL': 'Viral', 'PARASITARIA': 'Parasitaria', 'BACTERIANA': 'Bacteriana'}


def normalizar(texto):
    texto = unicodedata.normalize('NFD', str(texto or ''))
    texto = ''.join(c for c in texto if unicodedata.category(c) != 'Mn')
    return re.sub(r'\s+', ' ', texto).strip().lower()


def _lista(texto):
    return [t.strip() for t in re.split(r'[\n,;]+', texto or '') if t.strip()]


def _filas(vector):
    """[(enfermedad, tipo)] del vector, con los tipos alineados a las enfermedades."""
    enfermedades = _lista(vector.enfermedades)
    tipos = _lista(vector.tipo_enfermedad)
    return [(e, tipos[i] if i < len(tipos) else (tipos[0] if tipos else '')) for i, e in enumerate(enfermedades)]


def _guardar_filas(vector, filas):
    vector.enfermedades = '\n'.join(e for e, _ in filas)
    vector.tipo_enfermedad = '\n'.join(t or 'Viral' for _, t in filas)
    vector.save(update_fields=['enfermedades', 'tipo_enfermedad'])


def vectores_de(enfermedad, Vector):
    """Vectores de la base (ids) relacionados con la enfermedad: por enlace o por nombre científico."""
    ids = set()
    for rel in enfermedad.vectores.all():
        if rel.vector_id:
            ids.add(rel.vector_id)
        else:
            v = Vector.objects.filter(nombre_cientifico__iexact=rel.nombre_cientifico).first()
            if v:
                ids.add(v.id)
    return ids


def sincronizar_desde_enfermedad(enfermedad, Vector, antes_ids=frozenset(), nombre_antes=None, eliminada=False):
    """
    Pone (o quita) el nombre de la enfermedad en el texto de cada vector.
    antes_ids: vectores que tenía antes del cambio; nombre_antes: su nombre anterior (si cambió).
    """
    ahora_ids = set() if eliminada else vectores_de(enfermedad, Vector)
    nombres = {normalizar(enfermedad.nombre)} | ({normalizar(nombre_antes)} if nombre_antes else set())
    tipo = TIPO_TEXTO.get(enfermedad.tipo, '')
    for vector in Vector.objects.filter(id__in=set(antes_ids) | ahora_ids):
        filas = _filas(vector)
        if vector.id in ahora_ids:
            nuevas, puesta = [], False
            for e, t in filas:
                if normalizar(e) in nombres:
                    if not puesta:  # se reemplaza en su lugar (por si cambió el nombre)
                        nuevas.append((enfermedad.nombre, t or tipo))
                        puesta = True
                else:
                    nuevas.append((e, t))
            if not puesta:
                nuevas.append((enfermedad.nombre, tipo))
        else:
            nuevas = [(e, t) for e, t in filas if normalizar(e) not in nombres]
        if nuevas != filas:
            _guardar_filas(vector, nuevas)


def sincronizar_desde_vector(vector, Enfermedad, EnfermedadVector):
    """Crea o quita las relaciones EnfermedadVector según el texto de enfermedades del vector."""
    nombres = {normalizar(e) for e, _ in _filas(vector)}
    for enfermedad in Enfermedad.objects.all():
        rel = EnfermedadVector.objects.filter(enfermedad=enfermedad, vector=vector).first() or \
            EnfermedadVector.objects.filter(enfermedad=enfermedad, nombre_cientifico__iexact=vector.nombre_cientifico).first()
        if normalizar(enfermedad.nombre) in nombres:
            if rel is None:
                ultima = EnfermedadVector.objects.filter(enfermedad=enfermedad).order_by('-posicion').first()
                EnfermedadVector.objects.create(
                    enfermedad=enfermedad, vector=vector, nombre_cientifico=vector.nombre_cientifico,
                    nombre_comun=vector.nombre_comun or '', posicion=(ultima.posicion + 1) if ultima else 0,
                )
            elif rel.vector_id != vector.id or rel.nombre_cientifico != vector.nombre_cientifico:
                rel.vector = vector
                rel.nombre_cientifico = vector.nombre_cientifico
                rel.save(update_fields=['vector', 'nombre_cientifico'])
        elif rel is not None:
            rel.delete()
