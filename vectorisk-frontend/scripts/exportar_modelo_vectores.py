"""Convierte el identificador de vectores del proyecto anterior (PyTorch) a ONNX para el navegador.

Modelo original: MobileNetV2 (torchvision) con la cabeza Dropout(0.5) + Linear(1280, 10),
guardado como state_dict en analisis_vectores.pt. La salida son 10 logits, en el orden de
CLASES (orden alfabético de las carpetas del dataset, igual que ImageFolder); el softmax
se aplica en el navegador (src/presentation/clasificacion_vectores/identificar_vectores/identificador.js).

Uso (requiere torch, torchvision y onnx; no son dependencias de Vectorisk):
    python scripts/exportar_modelo_vectores.py RUTA/analisis_vectores.pt public/modelos/vectores.onnx
"""
import sys

import torch
import torch.nn as nn
from torchvision import models

CLASES = [
    'aedes-aegypti', 'amblyomma-cajennense', 'lutzomyia', 'ornithodoros',
    'panstrongylus-geniculatus', 'pulex-irritans', 'rhipicephalus-sanguineus',
    'rhodnius', 'simulium', 'triatoma-infestans',
]


def main(origen, destino):
    modelo = models.mobilenet_v2(weights=None)
    modelo.classifier = nn.Sequential(nn.Dropout(0.5), nn.Linear(modelo.last_channel, len(CLASES)))
    modelo.load_state_dict(torch.load(origen, map_location='cpu', weights_only=True))
    modelo.eval()
    torch.onnx.export(
        modelo, torch.zeros(1, 3, 224, 224), destino,
        input_names=['input'], output_names=['logits'], opset_version=17, dynamo=False,
    )
    print(f'Exportado: {destino}')


if __name__ == '__main__':
    main(sys.argv[1], sys.argv[2])
