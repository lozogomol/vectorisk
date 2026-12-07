"""Duración de cada fase en DÍAS ("7 – 14") o "AÑOS", para la columna DÍAS de la tarjeta SÍNTOMAS.
Convierte los textos anteriores ("1–2 SEMANAS" → "7 – 14", "≈ 2 MESES" → "60", "AÑOS A DÉCADAS" → "AÑOS").
Se conservan los días aproximados (ancho del tramo en la línea de tiempo)."""
from django.db import migrations

from enfermedades.duracion import a_dias, dias_promedio


def convertir(apps, schema_editor):
    Enfermedad = apps.get_model('enfermedades', 'Enfermedad')
    for e in Enfermedad.objects.all():
        fases = []
        for f in e.fases or []:
            dias = a_dias(f.get('duracion')) or ''
            fases.append({**f, 'duracion': dias, 'dias': f.get('dias') or dias_promedio(dias)})
        e.fases = fases
        e.save(update_fields=['fases'])


class Migration(migrations.Migration):
    dependencies = [('enfermedades', '0003_valores_cortos')]
    operations = [migrations.RunPython(convertir, migrations.RunPython.noop)]
