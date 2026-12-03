from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework import status
from rest_framework.permissions import AllowAny
from django.db.models import Q
from .models import RegistroLog
from .services import registrar_log

class LogsListView(APIView):
    permission_classes = [AllowAny]

    def get(self, request):
        qs = RegistroLog.objects.all()

        modulo = request.query_params.get('modulo', '').strip()
        if modulo and modulo.upper() != 'TODOS':
            qs = qs.filter(modulo__iexact=modulo)

        nivel = request.query_params.get('nivel', '').strip()
        if nivel and nivel.upper() != 'TODOS':
            qs = qs.filter(nivel__iexact=nivel)

        q = request.query_params.get('q', '').strip()
        if q:
            qs = qs.filter(
                Q(descripcion__icontains=q) |
                Q(accion__icontains=q) |
                Q(modulo__icontains=q) |
                Q(usuario__icontains=q)
            )

        limite = request.query_params.get('limit', '200')
        try:
            limite_num = int(limite)
            qs = qs[:limite_num]
        except ValueError:
            qs = qs[:200]

        datos = [
            {
                'id': log.id,
                'fecha': log.fecha.strftime("%d/%m/%Y %H:%M:%S"),
                'fecha_iso': log.fecha.isoformat(),
                'nivel': log.nivel,
                'modulo': log.modulo,
                'accion': log.accion,
                'descripcion': log.descripcion,
                'usuario': log.usuario,
                'ip': log.ip_address or '127.0.0.1',
            }
            for log in qs
        ]

        return Response({
            'total': len(datos),
            'logs': datos
        }, status=status.HTTP_200_OK)

    def post(self, request):
        modulo = request.data.get('modulo', 'SISTEMA')
        accion = request.data.get('accion', 'EVENTO')
        descripcion = request.data.get('descripcion', '')
        nivel = request.data.get('nivel', 'INFO')
        usuario = request.data.get('usuario', 'Administrador')
        ip = request.META.get('REMOTE_ADDR')

        if not descripcion:
            return Response({'error': 'La descripción es obligatoria.'}, status=status.HTTP_400_BAD_REQUEST)

        log = registrar_log(modulo, accion, descripcion, nivel=nivel, usuario=usuario, ip=ip)
        if log:
            return Response({
                'id': log.id,
                'mensaje': 'Log registrado correctamente.'
            }, status=status.HTTP_201_CREATED)
        return Response({'error': 'Error al crear log.'}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)

    def delete(self, request):
        RegistroLog.objects.all().delete()
        registrar_log('SISTEMA', 'LIMPIAR_LOGS', 'Se ha limpiado el historial de auditoría y logs.', nivel='WARNING')
        return Response({'mensaje': 'Historial de logs limpiado exitosamente.'}, status=status.HTTP_200_OK)
