import re

from rest_framework import serializers

from explorar_vectores.models import ExplorarVectores
from .models import Enfermedad, EnfermedadVector


# ---- Duración aproximada en días a partir del texto ("7–14 DÍAS", "4–8 SEMANAS", "AÑOS") ----
_UNIDADES = [
    (r'HORA', 1 / 24), (r'D[IÍ]A', 1), (r'SEMANA', 7), (r'MES', 30),
    (r'D[EÉ]CADA', 3650), (r'A[NÑ]O', 365),
]


def dias_aproximados(texto):
    t = str(texto or '').upper()
    factor = next((f for patron, f in _UNIDADES if re.search(patron, t)), None)
    if factor is None:
        return 1
    numeros = [float(n.replace(',', '.')) for n in re.findall(r'\d+(?:[.,]\d+)?', t)]
    if not numeros:  # "AÑOS", "SEMANAS A MESES": se toma una cantidad típica de la unidad
        return round(factor * 3, 2)
    return round(sum(numeros) / len(numeros) * factor, 2)


class EnfermedadVectorSerializer(serializers.ModelSerializer):
    vector = serializers.PrimaryKeyRelatedField(
        queryset=ExplorarVectores.objects.all(), allow_null=True, required=False,
    )
    nombre_cientifico = serializers.CharField(max_length=150, required=False, allow_blank=True)

    class Meta:
        model = EnfermedadVector
        fields = ['vector', 'nombre_cientifico', 'nombre_comun', 'transmision']

    def to_representation(self, instancia):
        datos = super().to_representation(instancia)
        vector = instancia.vector
        if vector is None:
            # Enlace por nombre: si el vector se registró después en /explorar-vectores
            vector = ExplorarVectores.objects.filter(nombre_cientifico__iexact=instancia.nombre_cientifico).first()
        datos['vector'] = vector.id if vector else None
        if vector is not None:
            datos['nombre_cientifico'] = vector.nombre_cientifico
            datos['nombre_comun'] = vector.nombre_comun or instancia.nombre_comun
        return datos

    def validate(self, datos):
        vector = datos.get('vector')
        if vector is not None:
            datos['nombre_cientifico'] = vector.nombre_cientifico
            if not datos.get('nombre_comun'):
                datos['nombre_comun'] = vector.nombre_comun or ''
        if not (datos.get('nombre_cientifico') or '').strip():
            raise serializers.ValidationError('Cada vector necesita un vector de la base o un nombre científico.')
        datos['nombre_cientifico'] = datos['nombre_cientifico'].strip()
        return datos


class EnfermedadSerializer(serializers.ModelSerializer):
    vectores = EnfermedadVectorSerializer(many=True, required=False)

    class Meta:
        model = Enfermedad
        fields = ['id', 'nombre', 'tipo', 'agente_causal', 'vacuna', 'tratamiento', 'fases', 'vectores']

    def validate_fases(self, fases):
        if not isinstance(fases, list):
            raise serializers.ValidationError('Las fases deben ser una lista.')
        limpias = []
        for fase in fases:
            if not isinstance(fase, dict) or not str(fase.get('nombre') or '').strip():
                raise serializers.ValidationError('Cada fase necesita un nombre.')
            sintomas = fase.get('sintomas') or []
            if isinstance(sintomas, str):
                sintomas = [s for s in re.split(r'[\n,;]+', sintomas)]
            sintomas = [str(s).strip() for s in sintomas if str(s).strip()]
            duracion = str(fase.get('duracion') or '').strip().upper()
            dias = fase.get('dias')
            try:
                dias = float(dias)
            except (TypeError, ValueError):
                dias = dias_aproximados(duracion)
            limpias.append({
                'nombre': str(fase['nombre']).strip(),
                'duracion': duracion,
                'dias': dias,
                'sintomas': sintomas,
                'descripcion': str(fase.get('descripcion') or '').strip(),
            })
        return limpias

    def validate_vectores(self, vectores):
        vistos = set()
        for v in vectores:
            clave = v['nombre_cientifico'].lower()
            if clave in vistos:
                raise serializers.ValidationError(f"El vector {v['nombre_cientifico']} está repetido.")
            vistos.add(clave)
        return vectores

    def _guardar_vectores(self, enfermedad, vectores):
        enfermedad.vectores.all().delete()
        for posicion, v in enumerate(vectores):
            EnfermedadVector.objects.create(enfermedad=enfermedad, posicion=posicion, **v)

    def create(self, datos):
        vectores = datos.pop('vectores', [])
        enfermedad = Enfermedad.objects.create(**datos)
        self._guardar_vectores(enfermedad, vectores)
        return enfermedad

    def update(self, enfermedad, datos):
        vectores = datos.pop('vectores', None)
        for campo, valor in datos.items():
            setattr(enfermedad, campo, valor)
        enfermedad.save()
        if vectores is not None:
            self._guardar_vectores(enfermedad, vectores)
        return enfermedad
