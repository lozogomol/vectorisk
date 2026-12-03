from django.contrib import admin
from django.contrib.auth.models import User
from django.contrib.auth.admin import UserAdmin as BaseUserAdmin
from .models import PerfilUsuario

# Definimos el PerfilUsuario como un Inline para que aparezca dentro de la edicin del Usuario
class PerfilUsuarioInline(admin.StackedInline):
    model = PerfilUsuario
    can_delete = False
    verbose_name_plural = 'Perfil de Roles de Vectorisk'

# Extendemos el UserAdmin por defecto
class UserAdmin(BaseUserAdmin):
    inlines = (PerfilUsuarioInline,)

# Re-registramos el modelo User
admin.site.unregister(User)
admin.site.register(User, UserAdmin)

# Tambin registramos el perfil solo por si quieren verlo suelto
@admin.register(PerfilUsuario)
class PerfilUsuarioAdmin(admin.ModelAdmin):
    list_display = ('user', 'rol')
    list_filter = ('rol',)
    search_fields = ('user__username', 'user__email')
