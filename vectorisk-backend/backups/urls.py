from django.urls import path
from .views import (
    BackupsListView,
    BackupDetailView,
    BackupDownloadView,
    BackupRestoreView
)

urlpatterns = [
    path('', BackupsListView.as_view(), name='backups_list'),
    path('<int:pk>/', BackupDetailView.as_view(), name='backup_detail'),
    path('<int:pk>/descargar/', BackupDownloadView.as_view(), name='backup_download'),
    path('<int:pk>/restaurar/', BackupRestoreView.as_view(), name='backup_restore'),
]
