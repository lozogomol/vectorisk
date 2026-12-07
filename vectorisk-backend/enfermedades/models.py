from django.db import models


class Enfermedad(models.Model):
    """Enfermedad transmitida por vectores (ABM de /explorar-enfermedades)."""

    VACUNA = (
        ('SI', 'Sí'),
        ('NO', 'No'),
        ('EN_DESARROLLO', 'En desarrollo'),
    )
    TRATAMIENTO = (
        ('SI', 'Sí'),
        ('SINTOMATICO', 'Sintomático'),
        ('NO', 'No'),
    )
    TIPO = (
        ('VIRAL', 'Viral'),
        ('PARASITARIA', 'Parasitaria'),
        ('BACTERIANA', 'Bacteriana'),
    )
    NIVEL_RIESGO = (
        ('BAJO', 'Bajo'),
        ('MEDIO', 'Medio'),
        ('ALTO', 'Alto'),
        ('MUY_ALTO', 'Muy alto'),
    )

    nombre = models.CharField(max_length=150, unique=True)
    tipo = models.CharField(max_length=20, choices=TIPO, blank=True, default='')
    # Nombre científico del agente, sin paréntesis ni aclaraciones (se muestra en cursiva)
    agente_causal = models.CharField(max_length=200, blank=True, default='')
    vacuna = models.CharField(max_length=20, choices=VACUNA, blank=True, default='')
    tratamiento = models.CharField(max_length=20, choices=TRATAMIENTO, blank=True, default='')
    # Nivel de riesgo que escribe el administrador (se muestra como "RIESGO: ALTO")
    nivel_riesgo = models.CharField(max_length=20, choices=NIVEL_RIESGO, blank=True, default='')
    # Fases en el cuerpo, en orden: [{nombre, duracion, dias, sintomas: [..], descripcion}]
    # "dias" es la duración aproximada en días (ancho del tramo en la línea de tiempo);
    # "descripcion" es la frase que se muestra cuando la fase no tiene síntomas.
    fases = models.JSONField(default=list, blank=True)

    class Meta:
        db_table = 'enfermedades'
        ordering = ['id']
        verbose_name = 'Enfermedad'
        verbose_name_plural = 'Enfermedades'

    def __str__(self):
        return self.nombre


class EnfermedadVector(models.Model):
    """Vector que transmite la enfermedad y cómo la transmite.

    Si el vector existe en /explorar-vectores se enlaza (vector); si no, se guardan
    solo sus nombres (y se enlaza solo cuando se registre con ese nombre científico).
    """

    enfermedad = models.ForeignKey(Enfermedad, on_delete=models.CASCADE, related_name='vectores')
    vector = models.ForeignKey(
        'explorar_vectores.ExplorarVectores', on_delete=models.SET_NULL,
        null=True, blank=True, related_name='enfermedades_transmitidas',
    )
    nombre_cientifico = models.CharField(max_length=150)
    nombre_comun = models.CharField(max_length=150, blank=True, default='')
    transmision = models.CharField(max_length=150, blank=True, default='')
    posicion = models.PositiveSmallIntegerField(default=0)

    class Meta:
        db_table = 'enfermedades_vectores'
        ordering = ['posicion', 'id']
        constraints = [
            models.UniqueConstraint(fields=['enfermedad', 'nombre_cientifico'], name='enfermedad_vector_unico'),
        ]

    def __str__(self):
        return f'{self.enfermedad} ← {self.nombre_cientifico}'
