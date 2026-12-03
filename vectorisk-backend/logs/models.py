from django.db import models

class RegistroLog(models.Model):
    NIVELES = [
        ('INFO', 'INFO'),
        ('SUCCESS', 'SUCCESS'),
        ('WARNING', 'WARNING'),
        ('ERROR', 'ERROR'),
    ]

    fecha = models.DateTimeField(auto_now_add=True, verbose_name="Fecha y Hora")
    nivel = models.CharField(max_length=20, choices=NIVELES, default='INFO', verbose_name="Nivel")
    modulo = models.CharField(max_length=100, default='SISTEMA', verbose_name="Módulo")
    accion = models.CharField(max_length=100, verbose_name="Acción")
    descripcion = models.TextField(verbose_name="Descripción")
    usuario = models.CharField(max_length=100, default='Administrador', verbose_name="Usuario")
    ip_address = models.GenericIPAddressField(null=True, blank=True, verbose_name="IP")

    class Meta:
        db_table = 'vectorisk_logs'
        ordering = ['-fecha']
        verbose_name = 'Registro de Log'
        verbose_name_plural = 'Registros de Logs'

    def __str__(self):
        return f"[{self.fecha.strftime('%d/%m/%Y %H:%M:%S')}] [{self.nivel}] {self.modulo}: {self.accion}"
