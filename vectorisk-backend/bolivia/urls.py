from django.urls import path
from .views import BoliviaView

urlpatterns = [
    path('bolivia/', BoliviaView.as_view(), name='bolivia'),
]
