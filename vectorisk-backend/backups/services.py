import os
import io
import json
import hashlib
from datetime import datetime
from django.conf import settings
from django.core.management import call_command
from django.utils import timezone
from .models import RegistroBackup

MAX_BACKUPS = 20
INTERVALO_SEGUNDOS = 7200  # 2 horas = 7200 segundos

def obtener_directorio_backups():
    base_dir = getattr(settings, 'BASE_DIR', None)
    if base_dir:
        directorio = os.path.join(str(base_dir), 'backups_storage')
    else:
        directorio = os.path.join(os.getcwd(), 'backups_storage')
    
    os.makedirs(directorio, exist_ok=True)
    return directorio

def calcular_checksum_archivo(ruta_archivo):
    sha256 = hashlib.sha256()
    with open(ruta_archivo, 'rb') as f:
        while chunk := f.read(65536):
            sha256.update(chunk)
    return sha256.hexdigest()

def aplicar_rotacion_limite_20():
    """
    Política FIFO: Si existen más de 20 respaldos exitosos, elimina
    los más antiguos tanto del disco como de la base de datos para
    mantener exactamente un máximo de 20.
    """
    try:
        from logs.services import registrar_log
    except ImportError:
        registrar_log = lambda *args, **kwargs: None

    respaldos_exitosos = list(RegistroBackup.objects.filter(estado='EXITOSO').order_by('-fecha_creacion'))
    if len(respaldos_exitosos) > MAX_BACKUPS:
        excedentes = respaldos_exitosos[MAX_BACKUPS:]
        for viejo in excedentes:
            nombre = viejo.nombre_archivo
            if viejo.ruta_archivo and os.path.exists(viejo.ruta_archivo):
                try:
                    os.remove(viejo.ruta_archivo)
                except OSError:
                    pass
            viejo.delete()
            registrar_log(
                modulo='BACKUPS',
                accion='ROTACION_LIMITE_20',
                descripcion=f"Rotación automática FIFO: se eliminó el respaldo más antiguo '{nombre}' para mantener el cupo máximo de 20.",
                nivel='INFO'
            )

def crear_respaldo(tipo='MANUAL', descripcion='', usuario='Administrador', ip='127.0.0.1'):
    """
    Genera un respaldo completo de las bases de datos de Vectorisk en formato JSON,
    calcula estadísticas, aplica la rotación de máximo 20 copias y registra en auditoría.
    """
    try:
        from logs.services import registrar_log
    except ImportError:
        registrar_log = lambda *args, **kwargs: None

    directorio = obtener_directorio_backups()
    timestamp = datetime.now().strftime('%Y%m%d_%H%M%S_%f')
    nombre_archivo = f"backup_vectorisk_{timestamp}_{tipo.lower()}.json"
    ruta_archivo = os.path.join(directorio, nombre_archivo)

    try:
        buffer = io.StringIO()
        # Exportar datos de los modelos clave de la plataforma
        call_command(
            'dumpdata',
            'explorar_vectores',
            'logs',
            'backups',
            indent=2,
            stdout=buffer
        )
        contenido = buffer.getvalue()
        buffer.close()

        # Conteo de registros incluidos
        total_registros = 0
        try:
            items = json.loads(contenido)
            total_registros = len(items) if isinstance(items, list) else 0
        except Exception:
            total_registros = 0

        # Guardar archivo físico en disco
        with open(ruta_archivo, 'w', encoding='utf-8') as f:
            f.write(contenido)

        tamano_bytes = os.path.getsize(ruta_archivo)
        checksum = calcular_checksum_archivo(ruta_archivo)

        desc_final = descripcion or (
            f"Respaldo automático cada 2h con {total_registros} registros"
            if tipo == 'AUTOMATICO'
            else f"Respaldo manual generado con {total_registros} registros"
        )

        registro = RegistroBackup.objects.create(
            nombre_archivo=nombre_archivo,
            ruta_archivo=ruta_archivo,
            tamano_bytes=tamano_bytes,
            tipo=tipo,
            estado='EXITOSO',
            total_registros=total_registros,
            descripcion=desc_final,
            checksum=checksum
        )

        # Aplicar regla estricta: Máximo 20 respaldos (rotación)
        aplicar_rotacion_limite_20()

        # Registrar en la bitácora de logs
        registrar_log(
            modulo='BACKUPS',
            accion='CREACION',
            descripcion=f"Copia de seguridad [{tipo}] generada: '{nombre_archivo}' ({registro.tamano_formateado}, {total_registros} registros).",
            nivel='SUCCESS',
            usuario=usuario,
            ip=ip
        )

        return registro

    except Exception as e:
        error_msg = f"Fallo al generar respaldo {tipo}: {str(e)}"
        RegistroBackup.objects.create(
            nombre_archivo=nombre_archivo,
            ruta_archivo=ruta_archivo,
            tamano_bytes=0,
            tipo=tipo,
            estado='ERROR',
            total_registros=0,
            descripcion=error_msg
        )
        registrar_log(
            modulo='BACKUPS',
            accion='ERROR_BACKUP',
            descripcion=error_msg,
            nivel='ERROR',
            usuario=usuario,
            ip=ip
        )
        raise e

def verificar_y_ejecutar_backup_automatico():
    """
    Verifica si han transcurrido 2 horas (7200 segundos) desde el último respaldo.
    Si se cumple la condición o no existe ninguno, crea un nuevo respaldo automático.
    """
    ultimo = RegistroBackup.objects.filter(estado='EXITOSO').order_by('-fecha_creacion').first()
    ahora = timezone.now()

    debe_ejecutar = False
    if not ultimo:
        debe_ejecutar = True
    else:
        segundos_transcurridos = (ahora - ultimo.fecha_creacion).total_seconds()
        if segundos_transcurridos >= INTERVALO_SEGUNDOS:
            debe_ejecutar = True

    if debe_ejecutar:
        return crear_respaldo(
            tipo='AUTOMATICO',
            descripcion='Respaldo automático programado (intervalo de 2 horas)',
            usuario='Scheduler_2h'
        )
    return None

def restaurar_respaldo(backup_id, usuario='Administrador', ip='127.0.0.1'):
    """
    Restaura la información de la base de datos a partir de un archivo de respaldo.
    """
    try:
        from logs.services import registrar_log
    except ImportError:
        registrar_log = lambda *args, **kwargs: None

    backup = RegistroBackup.objects.get(id=backup_id)
    if not os.path.exists(backup.ruta_archivo):
        raise FileNotFoundError(f"El archivo físico de respaldo '{backup.nombre_archivo}' no existe en el disco.")

    # Cargar datos con loaddata de Django
    call_command('loaddata', backup.ruta_archivo)

    registrar_log(
        modulo='BACKUPS',
        accion='RESTAURACION',
        descripcion=f"Base de datos restaurada exitosamente desde el respaldo '{backup.nombre_archivo}'.",
        nivel='WARNING',
        usuario=usuario,
        ip=ip
    )
    return True

def eliminar_respaldo(backup_id, usuario='Administrador', ip='127.0.0.1'):
    """
    Elimina un archivo de respaldo específico y su registro.
    """
    try:
        from logs.services import registrar_log
    except ImportError:
        registrar_log = lambda *args, **kwargs: None

    backup = RegistroBackup.objects.get(id=backup_id)
    nombre = backup.nombre_archivo
    if backup.ruta_archivo and os.path.exists(backup.ruta_archivo):
        try:
            os.remove(backup.ruta_archivo)
        except OSError:
            pass

    backup.delete()

    registrar_log(
        modulo='BACKUPS',
        accion='ELIMINACION',
        descripcion=f"Respaldo '{nombre}' eliminado del sistema por el usuario.",
        nivel='INFO',
        usuario=usuario,
        ip=ip
    )
    return True
