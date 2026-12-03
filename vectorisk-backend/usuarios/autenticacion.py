"""Token firmado para las rutas protegidas.

El login (AccesoView) entrega un token firmado con la SECRET_KEY; el frontend
lo manda como `Authorization: Bearer <token>`. No necesita tablas nuevas.
"""
from django.contrib.auth.models import User
from django.core import signing
from rest_framework.authentication import BaseAuthentication
from rest_framework.exceptions import AuthenticationFailed
from rest_framework.permissions import BasePermission

SALT = 'vectorisk.usuarios.acceso'
DURACION_SEGUNDOS = 60 * 60 * 12  # 12 horas


def crear_token(user):
    return signing.dumps({'uid': user.pk}, salt=SALT)


class TokenFirmadoAuthentication(BaseAuthentication):
    def authenticate(self, request):
        cabecera = request.headers.get('Authorization', '')
        if not cabecera.startswith('Bearer '):
            return None
        try:
            datos = signing.loads(cabecera[7:], salt=SALT, max_age=DURACION_SEGUNDOS)
        except signing.SignatureExpired:
            raise AuthenticationFailed('Tu sesión expiró. Vuelve a iniciar sesión.')
        except signing.BadSignature:
            raise AuthenticationFailed('Sesión no válida. Vuelve a iniciar sesión.')
        try:
            user = User.objects.get(pk=datos.get('uid'), is_active=True)
        except User.DoesNotExist:
            raise AuthenticationFailed('Usuario no encontrado.')
        return (user, None)

    def authenticate_header(self, request):
        # Hace que DRF responda 401 (y no 403) cuando falta el token
        return 'Bearer'


def rol_de(user):
    perfil = getattr(user, 'perfil', None)
    if perfil is not None:
        return perfil.rol
    if user.is_superuser:
        return 'SUPER_ADMIN'
    if user.is_staff:
        return 'ADMIN'
    return 'USER'


class EsSuperAdmin(BasePermission):
    """Mismo criterio que el frontend (canViewLogsAndBackups): rol SUPER_ADMIN."""
    message = 'Solo el súper administrador puede gestionar los respaldos.'

    def has_permission(self, request, view):
        user = request.user
        return bool(user and user.is_authenticated and (user.is_superuser or rol_de(user) == 'SUPER_ADMIN'))
