from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework import status
from django.contrib.auth.models import User
from django.contrib.auth import authenticate
from .models import PerfilUsuario
from .autenticacion import crear_token

class RegistroView(APIView):
    def post(self, request):
        data = request.data
        nombre = data.get('nombre')
        correo = data.get('correo')
        password = data.get('password')
        confirm_password = data.get('confirm_password')

        if not nombre or not correo or not password or not confirm_password:
            return Response({'error': 'Todos los campos son obligatorios.'}, status=status.HTTP_400_BAD_REQUEST)

        if password != confirm_password:
            return Response({'error': 'Las contraseñas no coinciden.'}, status=status.HTTP_400_BAD_REQUEST)

        if User.objects.filter(username=correo).exists() or User.objects.filter(email=correo).exists():
            return Response({'error': 'Este correo electrónico ya está registrado.'}, status=status.HTTP_400_BAD_REQUEST)

        try:
            # Creamos el usuario base
            user = User.objects.create_user(username=correo, email=correo, password=password, first_name=nombre)
            
            # Le creamos su perfil explícito con rol USER por defecto
            PerfilUsuario.objects.create(user=user, rol='USER')

            return Response({'mensaje': 'Usuario registrado exitosamente.', 'role': 'USER'}, status=status.HTTP_201_CREATED)
        except Exception as e:
            return Response({'error': str(e)}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)

class AccesoView(APIView):
    def post(self, request):
        data = request.data
        correo = data.get('correo')
        password = data.get('password')

        if not correo or not password:
            return Response({'error': 'Correo y contraseña son obligatorios.'}, status=status.HTTP_400_BAD_REQUEST)

        user = authenticate(username=correo, password=password)

        if user is not None:
            # Determinamos el rol:
            # Primero revisamos si tiene PerfilUsuario
            try:
                role = user.perfil.rol
            except PerfilUsuario.DoesNotExist:
                # Si no tiene perfil (ej. admin creado por consola), lo creamos o inferimos
                if user.is_superuser:
                    role = 'SUPER_ADMIN'
                elif user.is_staff:
                    role = 'ADMIN'
                else:
                    role = 'USER'
                # Guardamos el perfil para que ya aparezca en la BD
                PerfilUsuario.objects.create(user=user, rol=role)
                
            return Response({
                'mensaje': 'Acceso concedido',
                'token': crear_token(user),
                'user': {
                    'nombre': user.first_name,
                    'correo': user.email,
                    'role': role
                }
            }, status=status.HTTP_200_OK)
        else:
            return Response({'error': 'Credenciales inválidas.'}, status=status.HTTP_401_UNAUTHORIZED)
