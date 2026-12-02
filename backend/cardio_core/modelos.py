"""Carga de los modelos serializados (Fase 9) y predicción del riesgo."""
import json
import warnings
from functools import lru_cache

import joblib
import numpy as np
import sklearn

from . import config
from .esquemas import Paciente, PacienteCompleto


# ---------- Carga perezosa: cada archivo se lee una sola vez por proceso ----------
@lru_cache(maxsize=1)
def resultados() -> dict:
    """Cifras del entrenamiento generadas por ml/entrenar.py."""
    return json.loads(config.RUTA_RESULTADOS.read_text(encoding="utf-8"))


@lru_cache(maxsize=1)
def predictor() -> dict:
    """Regresión logística (StandardScaler + LogisticRegression) con 6 variables clínicas."""
    return joblib.load(config.RUTA_PREDICTOR)


@lru_cache(maxsize=1)
def modelo_final() -> dict:
    """Modelo final con las 12 variables, su nombre y el umbral del criterio de éxito."""
    return joblib.load(config.RUTA_FINAL)


@lru_cache(maxsize=1)
def prueba_final() -> tuple[np.ndarray, np.ndarray]:
    """Etiquetas reales y probabilidades del modelo final en el conjunto de prueba (20 %)."""
    with np.load(config.RUTA_PRUEBA) as z:
        return z["y"].astype(np.int8), z["p"].astype(float)


@lru_cache(maxsize=1)
def datos_gd() -> dict:
    """Datos escalados del predictor para ejecutar el gradiente descendente en vivo."""
    with np.load(config.RUTA_GD) as z:
        return {k: z[k] for k in z.files}


def cargar_todo() -> dict:
    """Carga todos los artefactos y devuelve un resumen (lo usa /api/salud)."""
    pred, fin = predictor(), modelo_final()
    y, _ = prueba_final()
    gd = datos_gd()
    resultados()
    entrenado_con = fin.get("sklearn")
    return {
        "modelo_final": {"nombre": fin["name"], "umbral": fin["threshold"], "variables": fin["features"], "parametros": fin.get("params")},
        "predictor": {"nombre": "Regresión logística con variables clínicas", "variables": pred["features"], "auc_prueba": pred["auc"]},
        "n_prueba": int(len(y)),
        "n_entrenamiento": int(len(gd["y_train"])),
        "sklearn_instalado": sklearn.__version__,
        "sklearn_entrenamiento": entrenado_con,
        "versiones_coinciden": entrenado_con in (None, sklearn.__version__),
    }


# ---------- Utilidades ----------
def calcular_imc(peso: float, altura_cm: float) -> float:
    """IMC = peso / altura² (en metros), redondeado a un decimal como en el preprocesamiento."""
    return round(peso / (altura_cm / 100) ** 2, 1)


def nivel_riesgo(p: float) -> str:
    if p >= 0.7:
        return "Riesgo alto"
    if p >= 0.5:
        return "Riesgo moderado: el modelo predice enfermedad"
    if p >= 0.3:
        return "Riesgo bajo a moderado"
    return "Riesgo bajo"


# ---------- Predicción con la regresión logística clínica ----------
def predecir(p: Paciente) -> dict:
    info = predictor()
    pipe, feats = info["model"], info["features"]
    imc = calcular_imc(p.peso, p.altura)
    valores = {"age": p.edad, "imc": imc, "ap_hi": p.sistolica, "ap_lo": p.diastolica,
               "cholesterol": p.colesterol, "active": int(p.activo)}
    x = np.array([[valores[f] for f in feats]], dtype=float)
    prob = float(pipe.predict_proba(x)[0, 1])

    # Aporte de cada variable respecto al paciente promedio: coeficiente × valor estandarizado
    scaler, lr = pipe.named_steps["scaler"], pipe.named_steps["model"]
    z = scaler.transform(x)[0]
    coef = lr.coef_[0]
    aportes = [{"variable": f, "nombre": config.NOMBRES[f], "valor": float(valores[f]),
                "z": round(float(z[i]), 4), "aporte": round(float(coef[i] * z[i]), 4)}
               for i, f in enumerate(feats)]
    aportes.sort(key=lambda a: -abs(a["aporte"]))

    return {
        "probabilidad": round(prob, 4),
        "clase": int(prob >= 0.5),
        "nivel": nivel_riesgo(prob),
        "imc": imc,
        "logit_base": round(float(lr.intercept_[0]), 4),
        "aportes": aportes,
        "modelo": "Regresión logística con variables clínicas (modelo_predictor.joblib)",
        "auc_prueba": info["auc"],
        "aviso": config.AVISO,
    }


# ---------- Predicción con el modelo final (12 variables) ----------
def predecir_final(p: PacienteCompleto) -> dict:
    info = modelo_final()
    feats, umbral = info["features"], float(info["threshold"])
    imc = calcular_imc(p.peso, p.altura)
    valores = {"age": p.edad, "gender": 1 if p.sexo == "hombre" else 0, "height": p.altura, "weight": p.peso,
               "imc": imc, "ap_hi": p.sistolica, "ap_lo": p.diastolica, "cholesterol": p.colesterol,
               "gluc": p.glucosa, "smoke": int(p.fuma), "alco": int(p.alcohol), "active": int(p.activo)}
    x = np.array([[valores[f] for f in feats]], dtype=float)
    with warnings.catch_warnings():
        # El modelo se entrenó con un DataFrame; aquí recibe un arreglo con las mismas columnas y en el mismo orden.
        warnings.filterwarnings("ignore", message="X does not have valid feature names")
        prob = float(info["model"].predict_proba(x)[0, 1])
    positivo = prob >= umbral
    return {
        "probabilidad": round(prob, 4),
        "umbral": umbral,
        "positivo": bool(positivo),
        "decision": "Derivar a una evaluación cardiológica" if positivo else "Sin indicación de derivación en el cribado",
        "imc": imc,
        "modelo": f"{info['name']} (modelo_final.joblib)",
        "nota": ("Usa las 12 variables. En este dataset fumar y el alcohol tienen un efecto engañoso "
                 "(ver el hallazgo de la sección 3), por eso la web usa el predictor clínico."),
        "aviso": config.AVISO,
    }
