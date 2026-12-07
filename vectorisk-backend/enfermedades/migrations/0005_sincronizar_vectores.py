"""
Une las dos versiones de la relación enfermedad ↔ vector (sin perder ninguna):
- si la enfermedad tiene el vector, el vector tiene la enfermedad en su texto;
- si el texto del vector nombra una enfermedad del catálogo, la enfermedad tiene el vector.
Desde aquí en adelante las dos se mantienen iguales (ver enfermedades/sincronizacion.py).
"""
from django.db import migrations

from enfermedades.sincronizacion import _filas, normalizar, sincronizar_desde_enfermedad


def unir(apps, schema_editor):
    Enfermedad = apps.get_model('enfermedades', 'Enfermedad')
    EnfermedadVector = apps.get_model('enfermedades', 'EnfermedadVector')
    Vector = apps.get_model('explorar_vectores', 'ExplorarVectores')
    por_nombre = {normalizar(e.nombre): e for e in Enfermedad.objects.all()}
    # texto del vector → relación
    for vector in Vector.objects.all():
        for nombre, _ in _filas(vector):
            enfermedad = por_nombre.get(normalizar(nombre))
            if enfermedad is None:
                continue
            rel = EnfermedadVector.objects.filter(enfermedad=enfermedad, vector=vector).first() or \
                EnfermedadVector.objects.filter(enfermedad=enfermedad, nombre_cientifico__iexact=vector.nombre_cientifico).first()
            if rel is None:
                ultima = EnfermedadVector.objects.filter(enfermedad=enfermedad).order_by('-posicion').first()
                EnfermedadVector.objects.create(
                    enfermedad=enfermedad, vector=vector, nombre_cientifico=vector.nombre_cientifico,
                    nombre_comun=vector.nombre_comun or '', posicion=(ultima.posicion + 1) if ultima else 0)
            elif rel.vector_id is None:
                rel.vector = vector
                rel.save(update_fields=['vector'])
    # relación → texto del vector
    for enfermedad in Enfermedad.objects.all():
        sincronizar_desde_enfermedad(enfermedad, Vector)


class Migration(migrations.Migration):
    dependencies = [
        ('enfermedades', '0004_duracion_en_dias'),
        ('explorar_vectores', '0006_explorarvectores_tipo_enfermedad'),
    ]
    operations = [migrations.RunPython(unir, migrations.RunPython.noop)]
