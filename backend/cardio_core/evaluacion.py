"""Evaluación del modelo final en el conjunto de prueba con cualquier umbral de decisión."""
import numpy as np

from . import config, modelos


def evaluar_umbral(umbral: float) -> dict:
    """Matriz de confusión y métricas del modelo final cuando se predice «enfermo» si p ≥ umbral."""
    y, p = modelos.prueba_final()
    pred = p >= umbral
    real = y == 1
    vp = int(np.sum(pred & real))
    fp = int(np.sum(pred & ~real))
    fn = int(np.sum(~pred & real))
    vn = int(np.sum(~pred & ~real))
    sens = vp / (vp + fn) if vp + fn else 0.0
    esp = vn / (vn + fp) if vn + fp else 0.0
    prec = vp / (vp + fp) if vp + fp else 0.0
    exac = (vp + vn) / len(y)
    f1 = 2 * prec * sens / (prec + sens) if prec + sens else 0.0
    return {
        "umbral": float(umbral),
        "vp": vp, "fp": fp, "fn": fn, "vn": vn,
        "sensibilidad": round(sens, 4),
        "especificidad": round(esp, 4),
        "precision": round(prec, 4),
        "exactitud": round(exac, 4),
        "f1": round(f1, 4),
        "tasa_falsos_positivos": round(1 - esp, 4),
        "cumple_criterio": sens >= config.SENSIBILIDAD_OBJETIVO,
        "n_prueba": int(len(y)),
        "modelo": modelos.modelo_final()["name"],
    }
