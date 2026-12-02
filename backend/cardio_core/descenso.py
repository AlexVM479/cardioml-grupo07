"""Gradiente descendente desde cero para la regresión logística del predictor.

Mismo procedimiento que la clase (y que ml/entrenar.py):
    J(w) = −(1/m) Σ [ y·log(p) + (1 − y)·log(1 − p) ],   p = 1 / (1 + e^(−Xw))
    w ← w − γ · ∇J(w),   ∇J(w) = (1/m) Xᵀ (p − y)
"""
import time

import numpy as np
from sklearn.metrics import roc_auc_score

from . import config, modelos

EPS = 1e-12


def _sigmoide(z: np.ndarray) -> np.ndarray:
    return 1.0 / (1.0 + np.exp(-np.clip(z, -500, 500)))


def _estado(perdidas: list[float]) -> str:
    """Clasifica la curva de pérdida: convergió, sigue bajando, oscila o diverge."""
    if not np.all(np.isfinite(perdidas)) or perdidas[-1] > perdidas[0]:
        return "diverge"
    if len(perdidas) > 1 and np.any(np.diff(perdidas) > 1e-9):
        return "oscila"
    if len(perdidas) > 1 and abs(perdidas[-1] - perdidas[-2]) < 1e-6:
        return "convergió"
    return "sigue bajando"


def descenso_gradiente(gamma: float, iteraciones: int) -> dict:
    datos = modelos.datos_gd()
    X = np.c_[np.ones(len(datos["X_train"])), datos["X_train"]]
    y = datos["y_train"].astype(float)
    m = len(y)

    inicio = time.perf_counter()
    w = np.zeros(X.shape[1])
    perdidas = []
    for _ in range(iteraciones):
        p = _sigmoide(X @ w)
        perdidas.append(float(-np.mean(y * np.log(p + EPS) + (1 - y) * np.log(1 - p + EPS))))
        w -= gamma * X.T @ (p - y) / m            # w ← w − γ·∇J(w)
    tiempo_ms = (time.perf_counter() - inicio) * 1000

    # Desempeño en el conjunto de prueba con los pesos aprendidos
    Xt = np.c_[np.ones(len(datos["X_test"])), datos["X_test"]]
    yt = datos["y_test"]
    pt = _sigmoide(Xt @ w)
    auc = float(roc_auc_score(yt, pt)) if np.all(np.isfinite(pt)) else 0.5
    exac = float(np.mean((pt >= 0.5) == (yt == 1)))

    lr = modelos.predictor()["model"].named_steps["model"]
    pesos_sk = [float(lr.intercept_[0])] + [float(c) for c in lr.coef_[0]]
    feats = [str(f) for f in datos["feats"]]
    return {
        "gamma": float(gamma),
        "iteraciones": int(iteraciones),
        "perdidas": [round(v, 6) for v in perdidas],
        "perdida_final": round(perdidas[-1], 6),
        "variables": ["Intercepto"] + [config.NOMBRES.get(f, f) for f in feats],
        "pesos": [round(float(v), 4) for v in w],
        "pesos_sklearn": [round(v, 4) for v in pesos_sk],
        "diferencia_maxima": round(float(np.max(np.abs(w - np.array(pesos_sk)))), 4),
        "auc_prueba": round(auc, 4),
        "exactitud_prueba": round(exac, 4),
        "estado": _estado(perdidas),
        "tiempo_ms": round(tiempo_ms, 1),
        "n_entrenamiento": int(m),
    }
