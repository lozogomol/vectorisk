"""Carga las enfermedades de semilla.py y conserva las que ya existían.

Antes no había tabla de enfermedades: cada vector de /explorar-vectores guardaba sus
enfermedades como texto (campos enfermedades y tipo_enfermedad). Esta migración:
  1. Crea las enfermedades de la semilla (si ya hay una con el mismo nombre, solo completa
     los campos vacíos) y sus vectores, enlazando los que existen en la base.
  2. Recorre los vectores de la base y, por cada enfermedad escrita en su texto, crea la
     enfermedad si falta y la relación con ese vector si falta.
No toca la tabla de vectores. Se puede volver a ejecutar sin duplicar nada.
"""
import re
import unicodedata

from django.db import migrations


def normalizar(texto):
    texto = unicodedata.normalize('NFD', str(texto or '')).encode('ascii', 'ignore').decode()
    return re.sub(r'\s+', ' ', texto).strip().lower()


def separar(texto):
    return [t.strip() for t in re.split(r'[\n,;]+', str(texto or '')) if t.strip()]


def cargar(apps, schema_editor):
    from enfermedades.semilla import ENFERMEDADES

    Enfermedad = apps.get_model('enfermedades', 'Enfermedad')
    EnfermedadVector = apps.get_model('enfermedades', 'EnfermedadVector')
    Vector = apps.get_model('explorar_vectores', 'ExplorarVectores')

    vectores_bd = list(Vector.objects.all())
    vector_por_nombre = {normalizar(v.nombre_cientifico): v for v in vectores_bd}

    def buscar_enfermedad(nombre):
        clave = normalizar(nombre)
        return next((e for e in Enfermedad.objects.all() if normalizar(e.nombre) == clave), None)

    def relacionar(enfermedad, nombre_cientifico, nombre_comun='', transmision='', vector=None):
        existente = next((r for r in EnfermedadVector.objects.filter(enfermedad=enfermedad)
                          if normalizar(r.nombre_cientifico) == normalizar(nombre_cientifico)), None)
        if existente:
            if existente.vector_id is None and vector is not None:
                existente.vector = vector
                existente.save(update_fields=['vector'])
            return
        EnfermedadVector.objects.create(
            enfermedad=enfermedad, vector=vector,
            nombre_cientifico=vector.nombre_cientifico if vector else nombre_cientifico,
            nombre_comun=(vector.nombre_comun if vector else '') or nombre_comun,
            transmision=transmision,
            posicion=EnfermedadVector.objects.filter(enfermedad=enfermedad).count(),
        )

    # 1) Semilla
    for datos in ENFERMEDADES:
        enfermedad = buscar_enfermedad(datos['nombre'])
        campos = {c: datos[c] for c in ('tipo', 'agente_causal', 'vacuna', 'tratamiento', 'fases')}
        if enfermedad is None:
            enfermedad = Enfermedad.objects.create(nombre=datos['nombre'], **campos)
        else:
            for campo, valor in campos.items():
                if not getattr(enfermedad, campo):
                    setattr(enfermedad, campo, valor)
            enfermedad.save()
        for v in datos['vectores']:
            relacionar(enfermedad, v['nombre_cientifico'], v['nombre_comun'], v['transmision'],
                       vector_por_nombre.get(normalizar(v['nombre_cientifico'])))

    # 2) Enfermedades que ya estaban escritas en cada vector de la base
    for vector in vectores_bd:
        tipos = separar(vector.tipo_enfermedad)
        for i, nombre in enumerate(separar(vector.enfermedades)):
            enfermedad = buscar_enfermedad(nombre)
            if enfermedad is None:
                tipo = tipos[i] if i < len(tipos) else (tipos[0] if tipos else '')
                enfermedad = Enfermedad.objects.create(nombre=nombre, tipo=tipo)
            relacionar(enfermedad, vector.nombre_cientifico, vector=vector)


class Migration(migrations.Migration):

    dependencies = [
        ('enfermedades', '0001_initial'),
        ('explorar_vectores', '0006_explorarvectores_tipo_enfermedad'),
    ]

    operations = [
        migrations.RunPython(cargar, migrations.RunPython.noop),
    ]
