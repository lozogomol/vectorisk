from django.urls import path
from .views import ExplorarVectoresView, ExplorarVectoresDetailView
from .explorar_vectores_pdf import ExplorarVectoresPDFView

urlpatterns = [
    path('', ExplorarVectoresView.as_view(), name='explorar_vectores'),
    path('<int:pk>/', ExplorarVectoresDetailView.as_view(), name='explorar_vectores_detail'),
    path('<int:pk>', ExplorarVectoresDetailView.as_view(), name='explorar_vectores_detail_no_slash'),
    path('<int:pk>/pdf/', ExplorarVectoresPDFView.as_view(), name='explorar_vectores_pdf'),
    path('<int:pk>/pdf', ExplorarVectoresPDFView.as_view(), name='explorar_vectores_pdf_no_slash'),
    path('pdf/<int:pk>/', ExplorarVectoresPDFView.as_view(), name='explorar_vectores_pdf_alt'),
    path('pdf/<int:pk>', ExplorarVectoresPDFView.as_view(), name='explorar_vectores_pdf_alt_no_slash'),
]