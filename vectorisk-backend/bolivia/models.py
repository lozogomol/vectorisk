from django.db import models

class Bolivia(models.Model):
    pais = models.CharField(max_length=100, default="Bolivia", editable=False)
    departamento = models.CharField(max_length=100)
    provincia = models.CharField(max_length=100, blank=True, null=True)
    municipio = models.CharField(max_length=100, blank=True, null=True)
    zona = models.CharField(max_length=150, blank=True, null=True)
    
    latitud = models.FloatField()
    longitud = models.FloatField()
    altitud = models.FloatField()
    
    temperatura_actual = models.FloatField()
    temperatura_max = models.FloatField()
    temperatura_min = models.FloatField()
    humedad_relativa = models.FloatField()
    precipitacion_acumulada = models.FloatField()
    velocidad_viento = models.FloatField(default=0.0)
    
    vector = models.TextField()
    enfermedad = models.TextField()
    
    NIVEL_RIESGO_CHOICES = [
        ('BAJO', 'Bajo'),
        ('MEDIO', 'Medio'),
        ('ALTO', 'Alto'),
        ('CRITICO', 'Crítico'),
    ]
    nivel_riesgo_reproduccion = models.CharField(
        max_length=20,
        choices=NIVEL_RIESGO_CHOICES,
        default='BAJO'
    )
    
    fecha = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        ubicacion = self.zona if self.zona else self.municipio
        return f"{self.departamento} - {ubicacion} ({self.nivel_riesgo_reproduccion})"
    