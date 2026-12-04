import os
import logging
import joblib
import pandas as pd
from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework import status
from .models import Bolivia
from .serializers import BoliviaSerializer
from .servicios import obtener_ubicacion, obtener_clima

logger = logging.getLogger(__name__)

CAMPOS_UBICACION = ('pais', 'departamento', 'provincia', 'municipio', 'zona')
CAMPOS_CLIMA = (
    'temperatura_actual', 'temperatura_max', 'temperatura_min', 'humedad_relativa',
    'precipitacion_acumulada', 'velocidad_viento', 'altitud',
)

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
MODELO_PATH = os.path.join(BASE_DIR, 'machine_learning', 'bolivia.pkl')
ENCODER_PATH = os.path.join(BASE_DIR, 'machine_learning', 'encoder_bolivia.pkl')

modelo = joblib.load(MODELO_PATH)
encoder = joblib.load(ENCODER_PATH)

VECTORES_SOPORTADOS = [
    {"vector": "Triatoma infestans", "enfermedad": "Chagas"},
    {"vector": "Triatoma sordida", "enfermedad": "Chagas"},
    {"vector": "Panstrongylus geniculatus", "enfermedad": "Chagas"},
    {"vector": "Rhodnius stali", "enfermedad": "Chagas"},
    {"vector": "Anopheles darlingi", "enfermedad": "Malaria"},
    {"vector": "Anopheles pseudopunctipennis", "enfermedad": "Malaria"},
    {"vector": "Aedes aegypti", "enfermedad": "Dengue/Zika"},
    {"vector": "Aedes albopictus", "enfermedad": "Dengue/Zika"},
    {"vector": "Haemagogus janthinomys", "enfermedad": "Fiebre Amarilla"},
    {"vector": "Sabethes chloropterus", "enfermedad": "Fiebre Amarilla"},
    {"vector": "Culex quinquefasciatus", "enfermedad": "Encefalitis/Nilo"},
    {"vector": "Mansonia titillans", "enfermedad": "Oropouche"},
    {"vector": "Lutzomyia longipalpis", "enfermedad": "Leishmaniasis"},
    {"vector": "Lutzomyia cruzi", "enfermedad": "Leishmaniasis"},
    {"vector": "Lutzomyia neivai", "enfermedad": "Leishmaniasis"},
    {"vector": "Culicoides paraensis", "enfermedad": "Oropouche"},
    {"vector": "Xenopsylla cheopis", "enfermedad": "Peste/Tifus"},
    {"vector": "Amblyomma tigrinum", "enfermedad": "Fiebre Manchada"},
    {"vector": "Rhipicephalus sanguineus", "enfermedad": "Ehrlichiosis"}
]

class BoliviaView(APIView):
    def get(self, request):
        zonas = Bolivia.objects.all()
        serializer = BoliviaSerializer(zonas, many=True)
        return Response(serializer.data, status=status.HTTP_200_OK)

    def post(self, request):
        lat = request.data.get('latitud')
        lon = request.data.get('longitud')

        if lat is None or lon is None:
            return Response(
                {"error": "Se requieren 'latitud' y 'longitud'"},
                status=status.HTTP_400_BAD_REQUEST
            )

        try:
            lat = float(lat)
            lon = float(lon)
        except (TypeError, ValueError):
            return Response(
                {"error": "Las coordenadas deben ser valores numéricos."},
                status=status.HTTP_400_BAD_REQUEST
            )

        LAT_MIN, LAT_MAX = -22.9, -9.65
        LON_MIN, LON_MAX = -69.6, -57.4

        if not (LAT_MIN <= lat <= LAT_MAX and LON_MIN <= lon <= LON_MAX):
            return Response(
                {"error": "Las coordenadas seleccionadas están fuera del territorio de Bolivia."},
                status=status.HTTP_400_BAD_REQUEST
            )

        # 1) Ubicación y 2) clima, independientes: si uno falla el otro sigue.
        #    Lo que falte va en None (el frontend lo muestra como "SIN DATOS"), nunca 0.
        servicios = {}
        ubicacion = obtener_ubicacion(lat, lon, servicios) or dict.fromkeys(CAMPOS_UBICACION)

        if ubicacion['pais'] and ubicacion['pais'] != 'Bolivia':
            return Response(
                {"error": "El punto analizado no corresponde a Bolivia."},
                status=status.HTTP_400_BAD_REQUEST
            )

        clima = obtener_clima(lat, lon, servicios) or {}
        clima = {campo: clima.get(campo) for campo in CAMPOS_CLIMA}
        clima_completo = all(v is not None for v in clima.values())

        respuesta_base = {
            **ubicacion,
            'pais': ubicacion['pais'] or 'Bolivia',
            'latitud': lat,
            'longitud': lon,
            **clima,
            'clima_disponible': clima_completo,
            'servicios': servicios,  # estado de cada API externa (diagnóstico)
        }

        if not clima_completo:
            # Sin clima completo no se puede evaluar el modelo ni guardar el análisis
            logger.error('Análisis sin clima completo para (%s, %s). Servicios: %s', lat, lon, servicios)
            return Response({
                **respuesta_base,
                'vector': None,
                'enfermedad': None,
                'nivel_riesgo_reproduccion': None,
            }, status=status.HTTP_200_OK)

        logger.info('Análisis Bolivia (%s, %s): %s', lat, lon, clima)

        # 3) Modelo: qué vectores podrían vivir con este clima
        vectores_detectados = []
        enfermedades_detectadas = set()
        for item in VECTORES_SOPORTADOS:
            try:
                datos_entrada = pd.DataFrame([{
                    'vector_codificado': encoder.transform([item["vector"]])[0],
                    'altitud': clima['altitud'],
                    'temperatura_actual': clima['temperatura_actual'],
                    'temperatura_max': clima['temperatura_max'],
                    'temperatura_min': clima['temperatura_min'],
                    'humedad_relativa': clima['humedad_relativa'],
                    'precipitacion_acumulada': clima['precipitacion_acumulada'],
                    'velocidad_viento': clima['velocidad_viento'],
                }])
                if modelo.predict(datos_entrada)[0] == 1:
                    vectores_detectados.append(item["vector"])
                    enfermedades_detectadas.add(item["enfermedad"])
            except Exception:
                logger.exception('Error evaluando el vector %s', item["vector"])

        logger.info('Resultado (%s, %s): %d vectores encontrados', lat, lon, len(vectores_detectados))

        try:
            nuevo_registro = Bolivia.objects.create(
                departamento=ubicacion['departamento'] or '',
                provincia=ubicacion['provincia'],
                municipio=ubicacion['municipio'],
                zona=ubicacion['zona'],
                latitud=lat,
                longitud=lon,
                **clima,
                vector=", ".join(vectores_detectados) if vectores_detectados else "Ninguno",
                enfermedad=", ".join(sorted(enfermedades_detectadas)) if enfermedades_detectadas else "Ninguna",
                nivel_riesgo_reproduccion='ALTO' if vectores_detectados else 'BAJO',
            )
        except Exception:
            logger.exception('No se pudo guardar el análisis de (%s, %s)', lat, lon)
            return Response(
                {"error": "No se pudo guardar el análisis."},
                status=status.HTTP_500_INTERNAL_SERVER_ERROR
            )

        return Response(
            {**BoliviaSerializer(nuevo_registro).data, 'clima_disponible': True, 'servicios': servicios},
            status=status.HTTP_201_CREATED
        )
