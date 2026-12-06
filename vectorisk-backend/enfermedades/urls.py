from django.urls import path

from .views import EnfermedadesView, EnfermedadDetalleView

urlpatterns = [
    path('', EnfermedadesView.as_view(), name='enfermedades'),
    path('<int:pk>/', EnfermedadDetalleView.as_view(), name='enfermedad_detalle'),
    path('<int:pk>', EnfermedadDetalleView.as_view(), name='enfermedad_detalle_sin_barra'),
]
