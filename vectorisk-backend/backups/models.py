from django.db import models

class RegistroBackup(models.Model):
    TIPO_CHOICES = [
        ('AUTOMATICO', 'Automático (Cada 2h)'),
        ('MANUAL', 'Manual'),
    ]
    ESTADO_CHOICES = [
        ('EXITOSO', 'Exitoso'),
        ('ERROR', 'Error'),
    ]

    nombre_archivo = models.CharField(max_length=255, unique=True)
    ruta_archivo = models.CharField(max_length=500)
    tamano_bytes = models.BigIntegerField(default=0)
    tipo = models.CharField(max_length=20, choices=TIPO_CHOICES, default='MANUAL')
    estado = models.CharField(max_length=20, choices=ESTADO_CHOICES, default='EXITOSO')
    total_registros = models.IntegerField(default=0)
    descripcion = models.TextField(blank=True, default='')
    checksum = models.CharField(max_length=64, blank=True, default='')
    fecha_creacion = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = 'vectorisk_backups'
        ordering = ['-fecha_creacion']
        verbose_name = 'Registro de Respaldo'
        verbose_name_plural = 'Registros de Respaldos'

    def __str__(self):
        return f"{self.nombre_archivo} [{self.tipo}]"

    @property
    def tamano_formateado(self):
        bytes_val = self.tamano_bytes
        if bytes_val < 1024:
            return f"{bytes_val} B"
        elif bytes_val < 1024 * 1024:
            return f"{bytes_val / 1024:.1f} KB"
        else:
            return f"{bytes_val / (1024 * 1024):.2f} MB"
