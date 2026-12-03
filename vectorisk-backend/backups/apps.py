import os
import time
import threading
from django.apps import AppConfig
from django.conf import settings

class BackupsConfig(AppConfig):
    default_auto_field = 'django.db.models.BigAutoField'
    name = 'backups'
    verbose_name = 'Gestión de Respaldos (Backups)'

    def ready(self):
        # El planificador solo corre si se activa explícitamente (en Render queda apagado)
        if os.environ.get('ENABLE_BACKUP_SCHEDULER', 'False').lower() != 'true':
            return
        # Iniciar el planificador en segundo plano solo en el proceso principal de Django
        if os.environ.get('RUN_MAIN') == 'true' or os.environ.get('WERKZEUG_RUN_MAIN') == 'true' or not settings.DEBUG:
            iniciar_demonio_backups_2h()

def iniciar_demonio_backups_2h():
    def bucle_verificacion():
        # Esperar 10 segundos tras el arranque inicial
        time.sleep(10)
        while True:
            try:
                from .services import verificar_y_ejecutar_backup_automatico
                verificar_y_ejecutar_backup_automatico()
            except Exception as e:
                pass
            # Verificar cada 60 segundos si se cumplió la ventana de 2 horas (7200s)
            time.sleep(60)

    hilo = threading.Thread(target=bucle_verificacion, daemon=True, name="VectoriskBackup2hThread")
    hilo.start()
