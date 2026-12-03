from django.contrib import admin
from .models import RegistroLog

@admin.register(RegistroLog)
class RegistroLogAdmin(admin.ModelAdmin):
    list_display = ('id', 'fecha', 'nivel', 'modulo', 'accion', 'usuario', 'descripcion')
    list_filter = ('nivel', 'modulo', 'fecha')
    search_fields = ('descripcion', 'accion', 'modulo', 'usuario')
    readonly_fields = ('fecha',)
