from rest_framework.permissions import BasePermission, SAFE_METHODS

from usuarios.autenticacion import rol_de


class LecturaAutenticadaEscrituraAdmin(BasePermission):
    """Listar y ver: cualquier usuario con sesión. Crear, editar y eliminar: solo ADMIN
    (mismo criterio que el frontend, canEditCreateDelete). Sin token: 401; otro rol: 403."""
    message = 'Solo el rol Administrador puede crear, modificar o eliminar enfermedades.'

    def has_permission(self, request, view):
        user = request.user
        if not (user and user.is_authenticated):
            return False
        if request.method in SAFE_METHODS:
            return True
        return rol_de(user) == 'ADMIN'
