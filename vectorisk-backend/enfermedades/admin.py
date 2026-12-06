from django.contrib import admin
from .models import Enfermedad, EnfermedadVector


class EnfermedadVectorInline(admin.TabularInline):
    model = EnfermedadVector
    extra = 0


@admin.register(Enfermedad)
class EnfermedadAdmin(admin.ModelAdmin):
    list_display = ('id', 'nombre', 'tipo', 'vacuna', 'tratamiento')
    inlines = [EnfermedadVectorInline]
