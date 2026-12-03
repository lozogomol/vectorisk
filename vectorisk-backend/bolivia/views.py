import os
import joblib
import requests
import pandas as pd
from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework import status
from .models import Bolivia
from .serializers import BoliviaSerializer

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

        if not lat or not lon:
            return Response(
                {"error": "Se requieren 'latitud' y 'longitud'"}, 
                status=status.HTTP_400_BAD_REQUEST
            )

        try:
            lat = float(lat)
            lon = float(lon)
        except ValueError:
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

        try:
            headers = {'User-Agent': 'VectoriskApp/1.0'}
            nom_url = f"https://nominatim.openstreetmap.org/reverse?format=json&lat={lat}&lon={lon}"
            nom_response = requests.get(nom_url, headers=headers).json()
            
            address = nom_response.get('address', {})
            pais = address.get('country', 'Bolivia')
            
            if pais != 'Bolivia':
                return Response(
                    {"error": "El punto analizado no corresponde a Bolivia."}, 
                    status=status.HTTP_400_BAD_REQUEST
                )

            departamento = address.get('state', '')
            provincia = address.get('county', '')
            municipio = address.get('city', address.get('town', address.get('village', '')))
            zona = address.get('suburb', address.get('neighbourhood', ''))

            meteo_url = (
                f"https://api.open-meteo.com/v1/forecast?"
                f"latitude={lat}&longitude={lon}&"
                f"current=temperature_2m,relative_humidity_2m,precipitation,wind_speed_10m&"
                f"daily=temperature_2m_max,temperature_2m_min&timezone=auto"
            )
            meteo_response = requests.get(meteo_url).json()

            current = meteo_response.get('current', {})
            daily = meteo_response.get('daily', {})

            temperatura_actual = current.get('temperature_2m', 0.0)
            humedad_relativa = current.get('relative_humidity_2m', 0.0)
            precipitacion = current.get('precipitation', 0.0)
            viento = current.get('wind_speed_10m', 0.0)
            
            temp_max = daily.get('temperature_2m_max', [temperatura_actual])[0]
            temp_min = daily.get('temperature_2m_min', [temperatura_actual])[0]
            altitud = meteo_response.get('elevation', 0.0)

            print("\n" + "="*40)
            print("NUEVO ANÁLISIS DE RIESGO BOLIVIA:")
            print(f"Lat/Lon: {lat}, {lon}")
            print(f"Altitud: {altitud} m")
            print(f"Temp Actual: {temperatura_actual} °C | Max: {temp_max} | Min: {temp_min}")
            print(f"Humedad: {humedad_relativa} % | Lluvia: {precipitacion} mm | Viento: {viento} km/h")
            print("-" * 40)

            vectores_detectados = []
            enfermedades_detectadas = set()

            for item in VECTORES_SOPORTADOS:
                try:
                    vector_codificado = encoder.transform([item["vector"]])[0]
                    
                    datos_entrada = pd.DataFrame([{
                        'vector_codificado': vector_codificado,
                        'altitud': altitud,
                        'temperatura_actual': temperatura_actual,
                        'temperatura_max': temp_max,
                        'temperatura_min': temp_min,
                        'humedad_relativa': humedad_relativa,
                        'precipitacion_acumulada': precipitacion,
                        'velocidad_viento': viento
                    }])

                    prediccion = modelo.predict(datos_entrada)[0]
                    
                    estado = "HABITABLE (1)" if prediccion == 1 else "No habitable (0)"
                    print(f"Evaluando {item['vector']:<28} -> {estado}")
                    
                    if prediccion == 1:
                        vectores_detectados.append(item["vector"])
                        enfermedades_detectadas.add(item["enfermedad"])
                        
                except Exception as e:
                    print(f"ERROR evaluando {item['vector']}: {e}")
                    continue
            
            print("-" * 40)
            print(f"RESULTADO FINAL: {len(vectores_detectados)} vectores encontrados.")
            print("="*40 + "\n")
            

            str_vectores = ", ".join(vectores_detectados) if vectores_detectados else "Ninguno"
            str_enfermedades = ", ".join(list(enfermedades_detectadas)) if enfermedades_detectadas else "Ninguna"
            nivel_riesgo = 'ALTO' if vectores_detectados else 'BAJO' 

            nuevo_registro = Bolivia.objects.create(
                departamento=departamento,
                provincia=provincia,
                municipio=municipio,
                zona=zona,
                latitud=lat,
                longitud=lon,
                altitud=altitud,
                temperatura_actual=temperatura_actual,
                temperatura_max=temp_max,
                temperatura_min=temp_min,
                humedad_relativa=humedad_relativa,
                precipitacion_acumulada=precipitacion,
                velocidad_viento=viento,
                vector=str_vectores,
                enfermedad=str_enfermedades,
                nivel_riesgo_reproduccion=nivel_riesgo
            )

            serializer = BoliviaSerializer(nuevo_registro)
            return Response(serializer.data, status=status.HTTP_201_CREATED)

        except Exception as e:
            return Response(
                {"error": f"Error al procesar los datos: {str(e)}"}, 
                status=status.HTTP_500_INTERNAL_SERVER_ERROR
            )