from django.contrib import admin
from .models import RegistroBackup

@admin.register(RegistroBackup)
class RegistroBackupAdmin(admin.ModelAdmin):
    list_display = ('id', 'nombre_archivo', 'tipo', 'estado', 'total_registros', 'tamano_bytes', 'fecha_creacion')
    list_filter = ('tipo', 'estado', 'fecha_creacion')
    search_fields = ('nombre_archivo', 'descripcion')
    readonly_fields = ('fecha_creacion', 'checksum')
