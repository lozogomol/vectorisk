"""Exporta el modelo de síntomas del proyecto viejo (RandomForest de scikit-learn) a un JSON
compacto que /identificar-enfermedades evalúa en el navegador (motor.js), sin backend ni ONNX.

Uso (con cualquier scikit-learn que abra el .pkl; se entrenó con la 1.8.0):
  python scripts/exportar_modelo_enfermedades.py RUTA/modelo_enfermedades_vectores.pkl \
         RUTA/analisis-enfermedades-vectores.csv \
         src/presentation/clasificacion_enfermedades/identificar_enfermedades/modelo_enfermedades.json

Formato de cada árbol (recorrido en preorden, una sola lista de enteros/decimales):
  nodo interno: índice de la variable (0..17); si es la edad (0) le sigue el umbral.
                Después viene el subárbol izquierdo (x <= umbral) y luego el derecho.
                Las variables 1..17 son 0/1 y su umbral siempre es 0.5, por eso no se guarda.
  hoja pura:    -(clase + 1) seguido de la cantidad de muestras (con bootstrap).
  hoja mixta:   -9 seguido de las 5 cantidades de muestras por clase.
Con las cantidades se reconstruyen las probabilidades de cada hoja y el peso de cada rama
(para "no sé": se promedian las dos ramas según cuántas muestras de entrenamiento fueron a cada una).

También guarda, por enfermedad, la proporción de casos con cada síntoma en el CSV de entrenamiento
(para estimar la probabilidad de que la persona responda SÍ a cada pregunta).
"""
import json
import sys

import joblib
import numpy as np
import pandas as pd


def exportar_arbol(arbol):
    t = arbol.tree_
    salida = []
    pila = [0]
    while pila:
        n = pila.pop()
        izq, der = t.children_left[n], t.children_right[n]
        if izq == -1:
            # value: fracciones (sklearn >= 1.4) o cantidades; se pasa siempre a cantidades enteras
            valor = t.value[n][0]
            cantidades = np.rint(valor / valor.sum() * t.weighted_n_node_samples[n]).astype(int)
            no_cero = np.flatnonzero(cantidades)
            if len(no_cero) == 1:
                salida += [-(int(no_cero[0]) + 1), int(cantidades[no_cero[0]])]
            else:
                salida += [-9] + [int(c) for c in cantidades]
            continue
        f = int(t.feature[n])
        salida.append(f)
        if f == 0:
            salida.append(round(float(t.threshold[n]), 2))
        elif abs(t.threshold[n] - 0.5) > 1e-6:
            raise ValueError(f'Umbral inesperado {t.threshold[n]} en la variable {f}')
        pila.append(der)  # el derecho se procesa después del izquierdo
        pila.append(izq)
    return salida


def main(ruta_pkl, ruta_csv, ruta_json):
    p = joblib.load(ruta_pkl)
    modelo, features = p['modelo'], p['features']
    clases = [str(c) for c in p['encoders']['enfermedad_detectada'].classes_]
    df = pd.read_csv(ruta_csv)
    tasas = {}
    for c in clases:
        sub = df[df['enfermedad_detectada'] == c]
        tasas[c] = {
            'n': int(len(sub)),
            'edades': [int(e) for e in sub['edad_paciente']],
            'sintomas': [round(float(sub[f].mean()), 4) for f in features[1:]],
        }
    salida = {
        'clases': clases,
        'features': features,
        'arboles': [exportar_arbol(a) for a in modelo.estimators_],
        'entrenamiento': tasas,
    }
    with open(ruta_json, 'w', encoding='utf-8') as f:
        json.dump(salida, f, separators=(',', ':'))
    print('OK', ruta_json, sum(len(a) for a in salida['arboles']), 'valores')


if __name__ == '__main__':
    main(*sys.argv[1:4])
