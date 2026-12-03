"""Crea (o actualiza) un usuario con rol SUPER_ADMIN que puede entrar a la app y a /admin/.

Uso:  python manage.py crear_superadmin

El login (usuarios.views.AccesoView) autentica con username = correo, así que
el username se guarda igual que el correo, como hace el registro.
"""
import getpass

from django.contrib.auth.models import User
from django.contrib.auth.password_validation import validate_password
from django.core.exceptions import ValidationError
from django.core.management.base import BaseCommand, CommandError
from django.core.validators import validate_email
from django.db import connection, transaction

from usuarios.models import PerfilUsuario


class Command(BaseCommand):
    help = 'Crea un usuario SUPER_ADMIN (activo, superusuario de Django) pidiendo los datos por consola.'

    def pedir(self, etiqueta, obligatorio=True):
        while True:
            valor = input(f'{etiqueta}: ').strip()
            if valor or not obligatorio:
                return valor
            self.stderr.write('  Este campo es obligatorio.')

    def pedir_correo(self):
        while True:
            correo = self.pedir('Correo').lower()
            try:
                validate_email(correo)
                return correo
            except ValidationError:
                self.stderr.write('  Correo no válido.')

    def pedir_password(self, user):
        while True:
            password = getpass.getpass('Contraseña: ')
            if not password:
                self.stderr.write('  La contraseña es obligatoria.')
                continue
            if password != getpass.getpass('Repite la contraseña: '):
                self.stderr.write('  Las contraseñas no coinciden.')
                continue
            try:
                validate_password(password, user=user)
            except ValidationError as e:
                self.stderr.write('  ' + ' '.join(e.messages))
                if input('  ¿Usarla de todas formas? [s/N]: ').strip().lower() != 's':
                    continue
            return password

    def handle(self, *args, **options):
        datos = connection.settings_dict
        self.stdout.write(f'Base de datos: {datos.get("NAME")} en {datos.get("HOST")}')

        nombre = self.pedir('Nombre')
        correo = self.pedir_correo()

        existente = User.objects.filter(username__iexact=correo).first() or User.objects.filter(email__iexact=correo).first()
        if existente:
            resp = input(f'Ya existe un usuario con ese correo ({existente.username}). ¿Actualizarlo a SUPER_ADMIN y cambiar su contraseña? [s/N]: ')
            if resp.strip().lower() != 's':
                raise CommandError('Cancelado, no se cambió nada.')

        user = existente or User(username=correo)
        user.username = correo
        user.email = correo
        user.first_name = nombre
        password = self.pedir_password(user)

        with transaction.atomic():
            user.set_password(password)
            user.is_active = True
            user.is_staff = True
            user.is_superuser = True
            user.save()
            PerfilUsuario.objects.update_or_create(user=user, defaults={'rol': 'SUPER_ADMIN'})

        accion = 'actualizado' if existente else 'creado'
        self.stdout.write(self.style.SUCCESS(
            f'Usuario {accion}: {correo} | rol SUPER_ADMIN | activo | superusuario de Django (puede entrar a /admin/).'
        ))
        self.stdout.write('Para entrar a la app usa ese correo como "Correo" en la pantalla de acceso.')
