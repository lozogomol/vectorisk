from django.contrib import admin
from .models import ExplorarVectores

@admin.register(ExplorarVectores)
class ExplorarVectoresAdmin(admin.ModelAdmin):
    list_display = ('nombre_cientifico', 'nombre_comun', 'orden', 'familia')
    search_fields = ('nombre_cientifico', 'nombre_comun', 'enfermedades')
    