from django.urls import path
from .views import RegistroView, AccesoView

urlpatterns = [
    path('registro/', RegistroView.as_view(), name='registro'),
    path('acceso/', AccesoView.as_view(), name='acceso'),
]