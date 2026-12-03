# Explorar Vectores PDF Generator
import os
import io
import re
import json
import base64
from datetime import datetime
from django.conf import settings
from django.http import HttpResponse
from django.shortcuts import get_object_or_404
from rest_framework.views import APIView
from rest_framework.permissions import AllowAny
from django.views.decorators.clickjacking import xframe_options_exempt
from django.utils.decorators import method_decorator
from xhtml2pdf import pisa
from .models import ExplorarVectores

def obtener_imagen_base64(imagen_field):
    if not imagen_field:
        return None
    try:
        ruta_archivo = getattr(imagen_field, 'path', None)
        if not ruta_archivo or not os.path.exists(ruta_archivo):
            # Intentar resolver archivo en directorio vectores
            nombre_limpio = os.path.basename(str(imagen_field).replace('\\', '/').strip('/'))
            posible_ruta = os.path.join(settings.BASE_DIR, 'vectores', nombre_limpio)
            if os.path.exists(posible_ruta):
                ruta_archivo = posible_ruta
            else:
                return None
        
        with open(ruta_archivo, 'rb') as f:
            datos = f.read()
            codificado = base64.b64encode(datos).decode('utf-8')
            ext = os.path.splitext(ruta_archivo)[1].lower().replace('.', '')
            if ext in ['jpg', 'jpeg']:
                mime = 'image/jpeg'
            elif ext == 'png':
                mime = 'image/png'
            elif ext == 'webp':
                mime = 'image/webp'
            else:
                mime = 'image/jpeg'
            return f"data:{mime};base64,{codificado}"
    except Exception as e:
        print(f"Error cargando imagen para PDF: {e}")
        return None

def parsear_enfermedades(enfermedades_str):
    if not enfermedades_str:
        return []
    if isinstance(enfermedades_str, list):
        return [str(e).replace('[', '').replace(']', '').replace('"', '').replace("'", '').strip() for e in enfermedades_str if e]
    
    limpio = str(enfermedades_str).strip()
    if limpio in ['[]', '[""]', "['']", '[null]', '']:
        return []
    try:
        parsed = json.loads(limpio)
        if isinstance(parsed, list):
            return [str(e).replace('[', '').replace(']', '').replace('"', '').replace("'", '').strip() for e in parsed if e]
    except Exception:
        pass
    
    limpio = limpio.replace('[', '').replace(']', '').replace('"', '').replace("'", '')
    items = []
    for line in limpio.split('\n'):
        for part in line.split(','):
            val = part.strip()
            if val:
                items.append(val)
    return items

def formatear_dias(dias_str):
    if not dias_str:
        return 'N/D'
    dias_limpio = str(dias_str).strip()
    if not dias_limpio or dias_limpio.upper() == 'N/D':
        return 'N/D'
    
    sin_dias = re.sub(r'd[ií]as', '', dias_limpio, flags=re.IGNORECASE).strip()
    sin_dias = re.sub(r'^[•\-\*]\s*', '', sin_dias).strip()
    
    # Buscar patrones de rango: ej "10 - 40", "10-40", "10 40", "100 - 300", "100 300"
    match_rango = re.match(r'^(\d+)\s*[-–—\s]+\s*(\d+)$', sin_dias)
    if match_rango:
        n1, n2 = match_rango.groups()
        return f"{n1} - {n2} DÍAS"
    
    # Si es un solo número: ej "30"
    match_uno = re.match(r'^(\d+)$', sin_dias)
    if match_uno:
        return f"{match_uno.group(1)} DÍAS"
    
    if sin_dias:
        if '-' in sin_dias or '–' in sin_dias or '—' in sin_dias:
            partes = re.split(r'[-–—]', sin_dias)
            if len(partes) == 2:
                return f"{partes[0].strip()} - {partes[1].strip()} DÍAS"
        return f"{sin_dias} DÍAS"
        
    return 'N/D'

def parsear_metamorfosis(vector):
    etapas_raw = getattr(vector, 'etapas_metamorfosis', '') or ''
    dias_raw = getattr(vector, 'dias_metamorfosis', '') or ''
    
    # Si viene en formato JSON estructurado
    if etapas_raw.strip().startswith('['):
        try:
            parsed = json.loads(etapas_raw)
            if isinstance(parsed, list) and len(parsed) > 0 and isinstance(parsed[0], dict):
                resultado = []
                for item in parsed:
                    etapa = str(item.get('etapa', '')).strip()
                    dias_val = str(item.get('dias', '')).strip()
                    if etapa or dias_val:
                        resultado.append({
                            'etapa': etapa or 'Etapa',
                            'dias': formatear_dias(dias_val)
                        })
                if resultado:
                    return resultado
        except Exception:
            pass

    etapas_lineas = [re.sub(r'^[•\-\*]\s*', '', line).strip() for line in etapas_raw.replace('\r', '').split('\n') if line.strip()]
    dias_lineas = [re.sub(r'^[•\*]\s*', '', line).strip() for line in dias_raw.replace('\r', '').split('\n') if line.strip()]
    
    max_len = max(len(etapas_lineas), len(dias_lineas))
    if max_len == 0:
        return []
    
    resultado = []
    for i in range(max_len):
        etapa = etapas_lineas[i] if i < len(etapas_lineas) else f"Etapa {i+1}"
        dias_val = dias_lineas[i] if i < len(dias_lineas) else "N/D"
        resultado.append({
            'etapa': etapa,
            'dias': formatear_dias(dias_val)
        })
    return resultado

def construir_html_ficha(vector):
    img_b64 = obtener_imagen_base64(vector.imagen)
    enfermedades = parsear_enfermedades(vector.enfermedades)
    ciclo = parsear_metamorfosis(vector)
    fecha_emision = datetime.now().strftime("%d/%m/%Y %H:%M")
    
    # Preparar fragmento de foto centrada arriba
    if img_b64:
        html_foto = f'<img src="{img_b64}" width="260" height="185" alt="{vector.nombre_cientifico}"/>'
    else:
        html_foto = '<div class="specimen-no-photo">Fotograf&iacute;a no disponible</div>'

    # Preparar fragmento de enfermedades
    if enfermedades:
        items_enf = "".join([f'<div class="disease-entry">&bull; {enf}</div>' for enf in enfermedades])
        html_enfermedades = f'<div>{items_enf}</div>'
    else:
        html_enfermedades = '<div class="disease-none">NINGUNA REPORTADA</div>'

    # Preparar fragmento de ciclo metamorfosis
    if ciclo:
        filas_ciclo = "".join([
            f'<tr><td width="52%" align="left" class="meta-stage-name">&bull; {item["etapa"]}</td><td width="48%" align="right" class="meta-stage-days">{item["dias"]}</td></tr>'
            for item in ciclo
        ])
        html_ciclo = f'<table class="meta-stages-table" width="100%" cellpadding="0" cellspacing="0">{filas_ciclo}</table>'
    else:
        html_ciclo = '<div class="disease-none">NO HAY DATOS REGISTRADOS</div>'

    # Renderizado con especificaciones exactas:
    # 1. Solo fondo blanco (#ffffff)
    # 2. Bordes con azul del sistema (#042C54) y acentos en #0074B7
    # 3. Encabezado sin tablas: Logo centrado, fecha abajo a la izquierda
    # 4. Entre tablas / secciones: exactamente 5mm de distancia
    # 5. Entre Nombre Común y Nombre Científico: exactamente 5mm de distancia
    # 6. Metamorfosis con el mismo tamaño y estilo que Enfermedades (10pt, padding, línea divisoria)
    # 7. Altitud uniforme y balanceada de las tablas
    # 8. Sin letra inclinada (sin cursiva ni italic)
    html = f"""<!DOCTYPE html>
<html lang="es">
<head>
    <meta charset="utf-8">
    <title>{vector.nombre_cientifico}</title>
    <style>
        @page {{
            size: a4 portrait;
            margin-top: 10mm;
            margin-bottom: 10mm;
            margin-left: 12mm;
            margin-right: 12mm;
        }}

        body {{
            font-family: Helvetica, Arial, sans-serif;
            color: #042C54;
            background-color: #ffffff;
            margin: 0;
            padding: 0;
            font-size: 9pt;
            line-height: 1.3;
            font-style: normal;
        }}

        /* 1. ENCABEZADO SIN TABLAS: LOGO CENTRADO, FECHA ABAJO A LA IZQUIERDA */
        .header-logo-center {{
            text-align: center;
            margin-bottom: 2mm;
        }}
        .brand-vector {{
            font-size: 22pt;
            font-weight: bold;
            color: #042C54;
            letter-spacing: -0.5px;
            font-style: normal;
        }}
        .brand-isk {{
            color: #0074B7;
            font-style: normal;
        }}
        .header-meta-left {{
            text-align: left;
            margin-bottom: 5mm;
        }}
        .header-meta-date {{
            font-size: 8pt;
            font-weight: bold;
            color: #042C54;
            font-style: normal;
        }}

        /* 2. TARJETA DE NOMBRES (5MM DE DISTANCIA ENTRE NOMBRE COMÚN Y NOMBRE CIENTÍFICO) */
        .names-card {{
            border: 2px solid #042C54;
            background-color: #ffffff;
            padding: 8px 10px;
            text-align: center;
            margin-bottom: 5mm;
        }}
        .common-name-title {{
            font-size: 16pt;
            font-weight: bold;
            color: #042C54;
            text-transform: uppercase;
            margin: 0;
            margin-bottom: 5mm;
            letter-spacing: 0.5px;
            font-style: normal;
        }}
        .scientific-name-sub {{
            font-size: 11pt;
            font-style: normal;
            font-weight: bold;
            color: #0074B7;
            margin: 0;
            text-transform: uppercase;
        }}

        /* 3. FOTO ARRIBA (DISTANCIA 5MM) */
        .photo-card {{
            border: 2px solid #042C54;
            background-color: #ffffff;
            padding: 6px;
            text-align: center;
            margin-bottom: 5mm;
        }}
        .specimen-no-photo {{
            height: 185px;
            line-height: 185px;
            text-align: center;
            background-color: #ffffff;
            color: #042C54;
            font-size: 10.5pt;
            font-weight: bold;
            border: 1px dashed #042C54;
            font-style: normal;
        }}

        /* 4. TABLA DE ESPECIFICACIONES TAXONÓMICAS (DISTANCIA 5MM) */
        .metric-cards-table {{
            width: 100%;
            margin-bottom: 5mm;
        }}
        .metric-card-cell {{
            width: 32%;
            border: 2px solid #042C54;
            background-color: #ffffff;
            padding: 8px 6px;
            text-align: center;
            vertical-align: middle;
        }}
        .metric-label {{
            font-size: 8pt;
            font-weight: bold;
            color: #0074B7;
            letter-spacing: 0.6px;
            text-transform: uppercase;
            margin-bottom: 3px;
            font-style: normal;
        }}
        .metric-value {{
            font-size: 11pt;
            font-weight: bold;
            color: #042C54;
            text-transform: uppercase;
            font-style: normal;
        }}

        /* 5. TABLAS ABAJO: ENFERMEDADES Y METAMORFOSIS (SIN LÍNEAS INTERNAS, TEXTO PROPORCIONAL Y CLARO) */
        .bottom-split-table {{
            width: 100%;
            margin-bottom: 5mm;
        }}
        .bottom-card-cell {{
            width: 48.5%;
            border: 2px solid #042C54;
            background-color: #ffffff;
            padding: 12px 14px;
            vertical-align: top;
        }}
        .card-header-label {{
            font-size: 11pt;
            font-weight: bold;
            color: #042C54;
            text-transform: uppercase;
            letter-spacing: 0.5px;
            margin-bottom: 8px;
            font-style: normal;
        }}

        /* LISTA DE ENFERMEDADES (SIN LÍNEAS, TAMAÑO 11PT NÍTIDO Y PROPORCIONADO) */
        .disease-entry {{
            font-size: 11pt;
            font-weight: bold;
            color: #042C54;
            padding: 3px 0;
            font-style: normal;
            line-height: 1.4;
        }}
        .disease-none {{
            font-size: 10pt;
            color: #042C54;
            font-style: normal;
            font-weight: bold;
            padding: 3px 0;
        }}

        /* TABLA DE METAMORFOSIS (SIN LÍNEAS, TAMAÑO 11PT NÍTIDO Y PROPORCIONADO) */
        .meta-stages-table {{
            width: 100%;
        }}
        .meta-stage-name {{
            font-size: 11pt;
            font-weight: bold;
            color: #042C54;
            padding: 3px 0;
            font-style: normal;
            line-height: 1.4;
        }}
        .meta-stage-days {{
            font-size: 11pt;
            font-weight: bold;
            color: #0074B7;
            text-align: right;
            padding: 3px 0;
            font-style: normal;
            line-height: 1.4;
            white-space: nowrap;
        }}

        /* 6. PIE DE PÁGINA (DISTANCIA 5MM) */
        .footer-banner {{
            margin-top: 5mm;
            border-top: 1.5px solid #042C54;
            background-color: #ffffff;
            padding-top: 4px;
            font-size: 7.5pt;
            font-weight: bold;
            color: #042C54;
            text-align: center;
            letter-spacing: 0.5px;
            font-style: normal;
        }}
    </style>
</head>
<body>

    <!-- 1. ENCABEZADO SIN TABLAS: LOGO CENTRADO, ABAJO A LA IZQUIERDA FECHA DE EMISIÓN -->
    <div class="header-logo-center">
        <span class="brand-vector">Vector<span class="brand-isk">isk</span></span>
    </div>
    <div class="header-meta-left">
        <div class="header-meta-date">Emisi&oacute;n: {fecha_emision}</div>
    </div>

    <!-- 2. TÍTULO / NOMBRES (5MM DE DISTANCIA ENTRE NOMBRE COMÚN Y NOMBRE CIENTÍFICO) -->
    <div class="names-card">
        <div class="common-name-title">{vector.nombre_comun or vector.nombre_cientifico}</div>
        <div class="scientific-name-sub">{vector.nombre_cientifico}</div>
    </div>

    <!-- 3. FOTO ARRIBA -->
    <div class="photo-card">
        {html_foto}
    </div>

    <!-- 4. TRES CAJAS TAXONÓMICAS -->
    <table class="metric-cards-table">
        <tr>
            <td class="metric-card-cell">
                <div class="metric-label">ORDEN:</div>
                <div class="metric-value">{vector.orden or 'N/D'}</div>
            </td>
            <td style="width: 2%;"></td>
            <td class="metric-card-cell">
                <div class="metric-label">FAMILIA:</div>
                <div class="metric-value">{vector.familia or 'N/D'}</div>
            </td>
            <td style="width: 2%;"></td>
            <td class="metric-card-cell">
                <div class="metric-label">TIPO METAMORFOSIS:</div>
                <div class="metric-value">{vector.tipo_metamorfosis or 'N/D'}</div>
            </td>
        </tr>
    </table>

    <!-- 5. TABLAS ABAJO -->
    <table class="bottom-split-table">
        <tr>
            <!-- TARJETA 1: ENFERMEDADES -->
            <td class="bottom-card-cell">
                <div class="card-header-label">ENFERMEDADES:</div>
                {html_enfermedades}
            </td>

            <td style="width: 3%;"></td>

            <!-- TARJETA 2: METAMORFOSIS -->
            <td class="bottom-card-cell">
                <div class="card-header-label">METAMORFOSIS:</div>
                {html_ciclo}
            </td>
        </tr>
    </table>

    <!-- 6. PIE DE PÁGINA -->
    <div class="footer-banner">
        Vectorisk &bull; Sistema Epidemiol&oacute;gico de Vigilancia y Control de Vectores
    </div>

</body>
</html>"""
    return html

def renderizar_pdf_vector(vector):
    html_content = construir_html_ficha(vector)
    pdf_buffer = io.BytesIO()
    pisa_status = pisa.pisaDocument(
        io.BytesIO(html_content.encode('utf-8')),
        pdf_buffer,
        encoding='utf-8'
    )
    if pisa_status.err:
        raise Exception(f"Error generando reporte PDF con xhtml2pdf: {pisa_status.err}")
    return pdf_buffer.getvalue()

@method_decorator(xframe_options_exempt, name='dispatch')
class ExplorarVectoresPDFView(APIView):
    permission_classes = [AllowAny]

    def get(self, request, pk):
        vector = get_object_or_404(ExplorarVectores, pk=pk)
        try:
            pdf_bytes = renderizar_pdf_vector(vector)
            
            slug_nombre = "".join([c if c.isalnum() else "_" for c in vector.nombre_cientifico]).strip("_")
            filename = f"ficha_vector_{vector.id}_{slug_nombre}.pdf"

            response = HttpResponse(pdf_bytes, content_type='application/pdf')
            es_descarga = request.query_params.get('download', '').lower() in ['true', '1', 'si', 'yes']
            disposition_type = 'attachment' if es_descarga else 'inline'
            
            response['Content-Disposition'] = f'{disposition_type}; filename="{filename}"'
            response['Cache-Control'] = 'no-cache, no-store, must-revalidate'

            try:
                from logs.services import registrar_log
                registrar_log(
                    modulo='REPORTES_PDF',
                    accion='DESCARGA' if es_descarga else 'VISUALIZAR',
                    descripcion=f"{'Descarga' if es_descarga else 'Visualización'} de reporte PDF para '{vector.nombre_comun or vector.nombre_cientifico}' (ID: {vector.id})",
                    nivel='INFO',
                    ip=request.META.get('REMOTE_ADDR')
                )
            except Exception:
                pass

            return response
        except Exception as e:
            return HttpResponse(
                f"Error al generar reporte PDF: {str(e)}",
                status=500,
                content_type='text/plain'
            )
