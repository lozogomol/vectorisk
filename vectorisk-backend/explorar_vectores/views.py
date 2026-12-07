from django.db import transaction
from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework import status
from django.shortcuts import get_object_or_404
from .models import ExplorarVectores
from .serializers import ExplorarVectoresSerializer


def _sincronizar(vector):
    """Misma relación en /explorar-enfermedades (ver enfermedades/sincronizacion.py)"""
    from enfermedades.models import Enfermedad, EnfermedadVector
    from enfermedades.sincronizacion import sincronizar_desde_vector
    sincronizar_desde_vector(vector, Enfermedad, EnfermedadVector)

class ExplorarVectoresView(APIView):
    def get(self, request):
        vectores = ExplorarVectores.objects.all().order_by('id')
        serializer = ExplorarVectoresSerializer(vectores, many=True)
        return Response(serializer.data, status=status.HTTP_200_OK)

    def post(self, request):
        serializer = ExplorarVectoresSerializer(data=request.data)
        if serializer.is_valid():
            with transaction.atomic():
                vec = serializer.save()
                _sincronizar(vec)
            try:
                from logs.services import registrar_log
                registrar_log('EXPLORAR_VECTORES', 'CREAR', f"Registrado nuevo espécimen '{vec.nombre_comun or vec.nombre_cientifico}' (ID: {vec.id})", nivel='SUCCESS', ip=request.META.get('REMOTE_ADDR'))
            except Exception:
                pass
            return Response(serializer.data, status=status.HTTP_201_CREATED)
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)

class ExplorarVectoresDetailView(APIView):
    def get_object(self, pk):
        return get_object_or_404(ExplorarVectores, pk=pk)

    def get(self, request, pk):
        vector = self.get_object(pk)
        serializer = ExplorarVectoresSerializer(vector)
        return Response(serializer.data, status=status.HTTP_200_OK)

    def put(self, request, pk):
        vector = self.get_object(pk)
        serializer = ExplorarVectoresSerializer(vector, data=request.data, partial=True)
        if serializer.is_valid():
            with transaction.atomic():
                vec = serializer.save()
                _sincronizar(vec)
            try:
                from logs.services import registrar_log
                registrar_log('EXPLORAR_VECTORES', 'MODIFICAR', f"Actualizado espécimen '{vec.nombre_comun or vec.nombre_cientifico}' (ID: {vec.id})", nivel='INFO', ip=request.META.get('REMOTE_ADDR'))
            except Exception:
                pass
            return Response(serializer.data, status=status.HTTP_200_OK)
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)

    def patch(self, request, pk):
        vector = self.get_object(pk)
        serializer = ExplorarVectoresSerializer(vector, data=request.data, partial=True)
        if serializer.is_valid():
            with transaction.atomic():
                vec = serializer.save()
                _sincronizar(vec)
            try:
                from logs.services import registrar_log
                registrar_log('EXPLORAR_VECTORES', 'MODIFICAR', f"Actualizado espécimen '{vec.nombre_comun or vec.nombre_cientifico}' (ID: {vec.id})", nivel='INFO', ip=request.META.get('REMOTE_ADDR'))
            except Exception:
                pass
            return Response(serializer.data, status=status.HTTP_200_OK)
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)

    def delete(self, request, pk):
        vector = self.get_object(pk)
        nom = vector.nombre_comun or vector.nombre_cientifico
        vector.delete()
        try:
            from logs.services import registrar_log
            registrar_log('EXPLORAR_VECTORES', 'ELIMINAR', f"Eliminado espécimen '{nom}' (ID: {pk})", nivel='WARNING', ip=request.META.get('REMOTE_ADDR'))
        except Exception:
            pass
        return Response(status=status.HTTP_204_NO_CONTENT)

    