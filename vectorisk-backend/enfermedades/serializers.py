import re

from rest_framework import serializers

from explorar_vectores.models import ExplorarVectores
from .duracion import a_dias, dias_promedio
from .models import Enfermedad, EnfermedadVector
from .sincronizacion import sincronizar_desde_enfermedad, vectores_de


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
        fields = ['id', 'nombre', 'tipo', 'agente_causal', 'vacuna', 'tratamiento', 'nivel_riesgo', 'fases', 'vectores']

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
            # DÍAS: "7", "7 – 14" o "AÑOS"
            duracion = a_dias(fase.get('duracion'))
            if duracion is None:
                raise serializers.ValidationError(
                    f'Días de la fase "{fase["nombre"]}": escribe solo números (7 o 7 – 14) o AÑOS.')
            dias = fase.get('dias')
            try:
                dias = float(dias)
            except (TypeError, ValueError):
                dias = dias_promedio(duracion)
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
        # misma relación en la ficha de cada vector (/explorar-vectores)
        sincronizar_desde_enfermedad(enfermedad, ExplorarVectores)
        return enfermedad

    def update(self, enfermedad, datos):
        vectores = datos.pop('vectores', None)
        antes_ids, nombre_antes = vectores_de(enfermedad, ExplorarVectores), enfermedad.nombre
        for campo, valor in datos.items():
            setattr(enfermedad, campo, valor)
        enfermedad.save()
        if vectores is not None:
            self._guardar_vectores(enfermedad, vectores)
        sincronizar_desde_enfermedad(enfermedad, ExplorarVectores, antes_ids, nombre_antes)
        return enfermedad
