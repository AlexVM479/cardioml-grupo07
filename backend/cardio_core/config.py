"""Rutas de los archivos generados por ml/entrenar.py y textos comunes."""
from pathlib import Path

BASE = Path(__file__).resolve().parent
RUTA_RESULTADOS = BASE / "datos" / "resultados.json"
RUTA_MODELOS = BASE / "modelos"
RUTA_PREDICTOR = RUTA_MODELOS / "modelo_predictor.joblib"
RUTA_FINAL = RUTA_MODELOS / "modelo_final.joblib"
RUTA_PRUEBA = RUTA_MODELOS / "prueba_final.npz"
RUTA_GD = RUTA_MODELOS / "datos_gd.npz"

# Nombres legibles de las variables del dataset
NOMBRES = {
    "age": "Edad",
    "gender": "Sexo",
    "height": "Altura",
    "weight": "Peso",
    "imc": "IMC",
    "ap_hi": "Presión sistólica",
    "ap_lo": "Presión diastólica",
    "cholesterol": "Colesterol",
    "gluc": "Glucosa",
    "smoke": "Fuma",
    "alco": "Alcohol",
    "active": "Actividad física",
}

# Criterio de éxito fijado en la Fase 1: sensibilidad de al menos 80 %
SENSIBILIDAD_OBJETIVO = 0.80

AVISO = "Ejercicio académico: no es una herramienta de diagnóstico médico."
