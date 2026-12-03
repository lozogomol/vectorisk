from rest_framework import serializers
from .models import Bolivia

class BoliviaSerializer(serializers.ModelSerializer):
    class Meta:
        model = Bolivia
        fields = '__all__'
        