import os
from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework import status
from usuarios.autenticacion import TokenFirmadoAuthentication, EsSuperAdmin
from django.http import FileResponse, Http404
from .models import RegistroBackup
from .services import (
    crear_respaldo,
    verificar_y_ejecutar_backup_automatico,
    restaurar_respaldo,
    eliminar_respaldo,
    MAX_BACKUPS,
    INTERVALO_SEGUNDOS
)

class BackupsListView(APIView):
    authentication_classes = [TokenFirmadoAuthentication]
    permission_classes = [EsSuperAdmin]

    def get(self, request):
        # Asegurar verificación de respaldo de 2h al consultar
        try:
            verificar_y_ejecutar_backup_automatico()
        except Exception:
            pass

        qs = RegistroBackup.objects.all().order_by('-fecha_creacion')
        lista = []
        for b in qs:
            lista.append({
                'id': b.id,
                'nombre_archivo': b.nombre_archivo,
                'tamano_bytes': b.tamano_bytes,
                'tamano_formateado': b.tamano_formateado,
                'tipo': b.tipo,
                'estado': b.estado,
                'total_registros': b.total_registros,
                'descripcion': b.descripcion,
                'checksum': b.checksum,
                'fecha': b.fecha_creacion.strftime("%d/%m/%Y %H:%M:%S"),
                'fecha_iso': b.fecha_creacion.isoformat(),
            })

        return Response({
            'success': True,
            'total': len(lista),
            'max_permitido': MAX_BACKUPS,
            'intervalo_horas': INTERVALO_SEGUNDOS // 3600,
            'backups': lista
        }, status=status.HTTP_200_OK)

    def post(self, request):
        usuario = request.data.get('usuario', 'Administrador')
        descripcion = request.data.get('descripcion', '')
        ip = request.META.get('REMOTE_ADDR', '127.0.0.1')

        try:
            nuevo = crear_respaldo(tipo='MANUAL', descripcion=descripcion, usuario=usuario, ip=ip)
            return Response({
                'success': True,
                'mensaje': f"Respaldo manual '{nuevo.nombre_archivo}' generado con éxito.",
                'backup': {
                    'id': nuevo.id,
                    'nombre_archivo': nuevo.nombre_archivo,
                    'tamano_bytes': nuevo.tamano_bytes,
                    'tamano_formateado': nuevo.tamano_formateado,
                    'tipo': nuevo.tipo,
                    'estado': nuevo.estado,
                    'total_registros': nuevo.total_registros,
                    'fecha': nuevo.fecha_creacion.strftime("%d/%m/%Y %H:%M:%S"),
                }
            }, status=status.HTTP_201_CREATED)
        except Exception as e:
            return Response({
                'success': False,
                'error': str(e)
            }, status=status.HTTP_500_INTERNAL_SERVER_ERROR)

class BackupDetailView(APIView):
    authentication_classes = [TokenFirmadoAuthentication]
    permission_classes = [EsSuperAdmin]

    def delete(self, request, pk):
        ip = request.META.get('REMOTE_ADDR', '127.0.0.1')
        try:
            eliminar_respaldo(pk, usuario='Administrador', ip=ip)
            return Response({
                'success': True,
                'mensaje': 'Copia de seguridad eliminada con éxito.'
            }, status=status.HTTP_200_OK)
        except RegistroBackup.DoesNotExist:
            return Response({'success': False, 'error': 'Respaldo no encontrado.'}, status=status.HTTP_404_NOT_FOUND)
        except Exception as e:
            return Response({'success': False, 'error': str(e)}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)

class BackupDownloadView(APIView):
    authentication_classes = [TokenFirmadoAuthentication]
    permission_classes = [EsSuperAdmin]

    def get(self, request, pk):
        try:
            backup = RegistroBackup.objects.get(id=pk)
            if not os.path.exists(backup.ruta_archivo):
                raise Http404("El archivo de respaldo no fue encontrado en el disco.")

            return FileResponse(
                open(backup.ruta_archivo, 'rb'),
                as_attachment=True,
                filename=backup.nombre_archivo,
                content_type='application/json'
            )
        except RegistroBackup.DoesNotExist:
            raise Http404("Respaldo no encontrado.")

class BackupRestoreView(APIView):
    authentication_classes = [TokenFirmadoAuthentication]
    permission_classes = [EsSuperAdmin]

    def post(self, request, pk):
        ip = request.META.get('REMOTE_ADDR', '127.0.0.1')
        try:
            restaurar_respaldo(pk, usuario='Administrador', ip=ip)
            return Response({
                'success': True,
                'mensaje': 'Base de datos restaurada exitosamente a partir del archivo seleccionado.'
            }, status=status.HTTP_200_OK)
        except RegistroBackup.DoesNotExist:
            return Response({'success': False, 'error': 'Respaldo no encontrado.'}, status=status.HTTP_404_NOT_FOUND)
        except Exception as e:
            return Response({'success': False, 'error': str(e)}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)
