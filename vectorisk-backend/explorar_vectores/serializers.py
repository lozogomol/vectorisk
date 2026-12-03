import json
from rest_framework import serializers
from .models import ExplorarVectores

class ExplorarVectoresSerializer(serializers.ModelSerializer):
    class Meta:
        model = ExplorarVectores
        fields = '__all__'

    def to_internal_value(self, data):
        
        if hasattr(data, 'dict'):
            payload = data.dict()
        elif hasattr(data, 'copy'):
            payload = data.copy()
        elif isinstance(data, dict):
            payload = dict(data)
        else:
            payload = data

        raw_etapas = payload.get('etapas_metamorfosis')
        if isinstance(raw_etapas, str):
            try:
                parsed_etapas = json.loads(raw_etapas)
                payload['etapas_metamorfosis'] = parsed_etapas
            except Exception:
                pass

      
        # Eliminar 'dias' del payload ya que no existe en el modelo
        payload.pop('dias', None)

        # Sanitizar enfermedades para evitar que se guarden corchetes o literales '[]'
        raw_enf = payload.get('enfermedades')
        if isinstance(raw_enf, list):
            payload['enfermedades'] = '\n'.join([str(x).strip('[]"\' ') for x in raw_enf if str(x).strip('[]"\' ')])
        elif isinstance(raw_enf, str):
            clean_enf = raw_enf.strip()
            if clean_enf in ('[]', '[""]', "['']", '[null]'):
                payload['enfermedades'] = ''
            else:
                payload['enfermedades'] = raw_enf.replace('[', '').replace(']', '').strip()

        # Sanitizar dias_metamorfosis
        raw_dias = payload.get('dias_metamorfosis')
        if isinstance(raw_dias, list):
            payload['dias_metamorfosis'] = '\n'.join([str(x).strip('[]"\' ') for x in raw_dias if str(x).strip('[]"\' ')])
        elif isinstance(raw_dias, str):
            clean_dias = raw_dias.strip()
            if clean_dias in ('[]', '[""]', "['']", '[null]'):
                payload['dias_metamorfosis'] = ''
            else:
                payload['dias_metamorfosis'] = raw_dias.replace('[', '').replace(']', '').strip()

        # Sanitizar etapas_metamorfosis: guardar SOLO las etapas (texto plano sin JSON ni dias repetidos)
        raw_etapas = payload.get('etapas_metamorfosis')
        if isinstance(raw_etapas, list):
            etapas_nombres = []
            dias_extraidos = []
            for item in raw_etapas:
                if isinstance(item, dict):
                    e_name = str(item.get('etapa', '')).replace('[', '').replace(']', '').strip()
                    d_val = str(item.get('dias', '')).replace('[', '').replace(']', '').strip()
                    if e_name:
                        etapas_nombres.append(e_name)
                    if d_val:
                        dias_extraidos.append(d_val)
                elif isinstance(item, str):
                    s_clean = item.replace('[', '').replace(']', '').strip()
                    if s_clean:
                        etapas_nombres.append(s_clean)

            payload['etapas_metamorfosis'] = '\n'.join(etapas_nombres)
            if not payload.get('dias_metamorfosis') and dias_extraidos:
                payload['dias_metamorfosis'] = '\n'.join(dias_extraidos)
        elif isinstance(raw_etapas, str):
            clean_str = raw_etapas.strip()
            if clean_str in ('[]', '[""]', "['']", '[null]'):
                payload['etapas_metamorfosis'] = ''
            elif clean_str.startswith('[') and clean_str.endswith(']'):
                try:
                    parsed = json.loads(clean_str)
                    if isinstance(parsed, list):
                        etapas_nombres = []
                        dias_extraidos = []
                        for item in parsed:
                            if isinstance(item, dict):
                                e_name = str(item.get('etapa', '')).replace('[', '').replace(']', '').strip()
                                d_val = str(item.get('dias', '')).replace('[', '').replace(']', '').strip()
                                if e_name:
                                    etapas_nombres.append(e_name)
                                if d_val:
                                    dias_extraidos.append(d_val)
                            elif isinstance(item, str):
                                s_clean = item.replace('[', '').replace(']', '').strip()
                                if s_clean:
                                    etapas_nombres.append(s_clean)
                        payload['etapas_metamorfosis'] = '\n'.join(etapas_nombres)
                        if not payload.get('dias_metamorfosis') and dias_extraidos:
                            payload['dias_metamorfosis'] = '\n'.join(dias_extraidos)
                    else:
                        payload['etapas_metamorfosis'] = clean_str.replace('[', '').replace(']', '').strip()
                except Exception:
                    payload['etapas_metamorfosis'] = clean_str.replace('[', '').replace(']', '').strip()
            else:
                payload['etapas_metamorfosis'] = raw_etapas.replace('[', '').replace(']', '').strip()

        return super().to_internal_value(payload)

        