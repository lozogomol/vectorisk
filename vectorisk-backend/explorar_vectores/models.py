from django.db import models


class ExplorarVectores(models.Model):
    nombre_cientifico = models.CharField(max_length=150, unique=True)
    nombre_comun = models.CharField(max_length=150, blank=True, null=True)
    orden = models.CharField(max_length=100)
    familia = models.CharField(max_length=100)
    enfermedades = models.TextField()
    tipo_enfermedad = models.CharField(max_length=150, blank=True, null=True, default='')
    tipo_metamorfosis = models.CharField(max_length=100, blank=True, null=True, default='')
    dias_metamorfosis = models.TextField(blank=True, null=True, default='')
    etapas_metamorfosis = models.TextField(blank=True, null=True, default='')
    imagen = models.ImageField(upload_to='vectores/', blank=True, null=True)

    class Meta:
        db_table = 'explorar_vectores'
        verbose_name = 'Explorar Vector'
        verbose_name_plural = 'Explorar Vectores'
    
    def __str__(self):
        return self.nombre_cientifico
