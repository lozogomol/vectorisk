from django.contrib import admin
from .models import Bolivia

@admin.register(Bolivia)
class BoliviaAdmin(admin.ModelAdmin):
    list_display = ('departamento', 'municipio', 'zona', 'temperatura_actual', 'vector', 'nivel_riesgo_reproduccion')
    list_filter = ('departamento', 'nivel_riesgo_reproduccion', 'vector', 'enfermedad')
    search_fields = ('departamento', 'municipio', 'zona', 'vector')
    