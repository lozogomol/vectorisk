from django.urls import path
from .views import LogsListView

urlpatterns = [
    path('', LogsListView.as_view(), name='logs_list'),
]
