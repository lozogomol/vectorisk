from django.contrib import admin
from django.urls import path, include, re_path
from django.conf import settings
from django.views.static import serve
import os
from explorar_vectores.explorar_vectores_pdf import ExplorarVectoresPDFView

urlpatterns = [
    path('admin/', admin.site.urls),
    path('bolivia/', include('bolivia.urls')), 
    path('logs/', include('logs.urls')),
    path('logs', include('logs.urls')),
    path('backups/', include('backups.urls')),
    path('backups', include('backups.urls')),
    path('usuarios/', include('usuarios.urls')),

    # ABM de enfermedades (listar/ver con sesión; crear/editar/eliminar solo ADMIN)
    path('enfermedades/', include('enfermedades.urls')),
    path('api/enfermedades/', include('enfermedades.urls')),

    # Rutas principales del módulo Explorar Vectores (soporta guion bajo, guion medio y prefijo api)
    path('explorar_vectores/', include('explorar_vectores.urls')),
    path('explorar-vectores/', include('explorar_vectores.urls')),
    path('api/vectores/', include('explorar_vectores.urls')),

    # Rutas para generación de reportes PDF
    path('pdf/explorar_vectores/<int:pk>/', ExplorarVectoresPDFView.as_view(), name='pdf_explorar_vectores'),
    path('pdf/explorar_vectores/<int:pk>', ExplorarVectoresPDFView.as_view(), name='pdf_explorar_vectores_no_slash'),
    path('pdf/explorar-vectores/<int:pk>/', ExplorarVectoresPDFView.as_view(), name='pdf_explorar_vectores_hyphen'),
    path('pdf/explorar-vectores/<int:pk>', ExplorarVectoresPDFView.as_view(), name='pdf_explorar_vectores_hyphen_no_slash'),

    # Rutas de Imágenes y Multimedia de Explorar Vectores
    re_path(r'^imagenes/explorar_vectores/(?P<path>.*)$', serve, {'document_root': os.path.join(settings.BASE_DIR, 'vectores')}),
    re_path(r'^imagenes/explorar-vectores/(?P<path>.*)$', serve, {'document_root': os.path.join(settings.BASE_DIR, 'vectores')}),
    re_path(r'^imagenes/(?P<path>.*)$', serve, {'document_root': os.path.join(settings.BASE_DIR, 'vectores')}),
    re_path(r'^vectores/(?P<path>.*)$', serve, {'document_root': os.path.join(settings.BASE_DIR, 'vectores')}),
    re_path(r'^media/(?P<path>.*)$', serve, {'document_root': os.path.join(settings.BASE_DIR, 'vectores')}),
]
