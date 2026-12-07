from django.db import transaction
from django.shortcuts import get_object_or_404
from rest_framework import status
from rest_framework.response import Response
from rest_framework.views import APIView

from usuarios.autenticacion import TokenFirmadoAuthentication
from .models import Enfermedad
from .permisos import LecturaAutenticadaEscrituraAdmin
from .serializers import EnfermedadSerializer
from .sincronizacion import sincronizar_desde_enfermedad, vectores_de
from explorar_vectores.models import ExplorarVectores


def _log(accion, descripcion, nivel, request):
    try:
        from logs.services import registrar_log
        registrar_log('EXPLORAR_ENFERMEDADES', accion, descripcion, nivel=nivel,
                      usuario=getattr(request.user, 'username', 'Administrador'), ip=request.META.get('REMOTE_ADDR'))
    except Exception:
        pass


class BaseEnfermedades(APIView):
    authentication_classes = [TokenFirmadoAuthentication]
    permission_classes = [LecturaAutenticadaEscrituraAdmin]

    def consulta(self):
        return Enfermedad.objects.prefetch_related('vectores__vector')


class EnfermedadesView(BaseEnfermedades):
    def get(self, request):
        return Response(EnfermedadSerializer(self.consulta(), many=True).data)

    @transaction.atomic
    def post(self, request):
        serializer = EnfermedadSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        enfermedad = serializer.save()
        _log('CREAR', f"Registrada la enfermedad '{enfermedad.nombre}' (ID: {enfermedad.id})", 'SUCCESS', request)
        return Response(EnfermedadSerializer(enfermedad).data, status=status.HTTP_201_CREATED)


class EnfermedadDetalleView(BaseEnfermedades):
    def get(self, request, pk):
        return Response(EnfermedadSerializer(get_object_or_404(self.consulta(), pk=pk)).data)

    @transaction.atomic
    def put(self, request, pk):
        enfermedad = get_object_or_404(Enfermedad, pk=pk)
        serializer = EnfermedadSerializer(enfermedad, data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        enfermedad = serializer.save()
        _log('MODIFICAR', f"Actualizada la enfermedad '{enfermedad.nombre}' (ID: {enfermedad.id})", 'INFO', request)
        return Response(EnfermedadSerializer(enfermedad).data)

    patch = put

    @transaction.atomic
    def delete(self, request, pk):
        enfermedad = get_object_or_404(Enfermedad, pk=pk)
        nombre = enfermedad.nombre
        antes_ids = vectores_de(enfermedad, ExplorarVectores)
        enfermedad.delete()
        # se quita también de la ficha de sus vectores
        sincronizar_desde_enfermedad(enfermedad, ExplorarVectores, antes_ids, eliminada=True)
        _log('ELIMINAR', f"Eliminada la enfermedad '{nombre}' (ID: {pk})", 'WARNING', request)
        return Response(status=status.HTTP_204_NO_CONTENT)
