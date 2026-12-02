"""
CardioML · Proyecto de Machine Learning · ODS 3 (Salud y bienestar)
Grupo 07 · Sistemas Inteligentes · UNMSM-FISI · 2026-II

Ciclo de vida completo del modelo (fases 1 a 9):
limpieza, análisis exploratorio, división 80/20, seis clasificadores en pipelines,
validación cruzada 5-fold, GridSearchCV, simulated annealing, umbral de decisión,
gradiente descendente desde cero y K-Means (anexo).

Genera:
  backend/cardio_core/datos/resultados.json      cifras que muestran la API y la web
  backend/cardio_core/modelos/modelo_final.joblib     modelo final (12 variables) + umbral
  backend/cardio_core/modelos/modelo_predictor.joblib regresión logística clínica (6 variables)
  backend/cardio_core/modelos/prueba_final.npz        etiquetas y probabilidades del conjunto de prueba
  backend/cardio_core/modelos/datos_gd.npz            datos escalados para el gradiente descendente en vivo
  frontend/src/data/resultados.json              copia de respaldo para la web

Uso (desde la carpeta ml/):
  python entrenar.py                 # usa datos/cardio_train.csv
  python entrenar.py ruta/al/csv
Tarda varios minutos (el simulated annealing y GridSearchCV entrenan cientos de modelos).
"""
import sys, json, math, time
from pathlib import Path

import joblib
import numpy as np
import pandas as pd
import sklearn
from sklearn.model_selection import train_test_split, StratifiedKFold, cross_validate, GridSearchCV, cross_val_score
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import StandardScaler
from sklearn.linear_model import LogisticRegression
from sklearn.neighbors import KNeighborsClassifier
from sklearn.tree import DecisionTreeClassifier
from sklearn.ensemble import RandomForestClassifier, HistGradientBoostingClassifier
from sklearn.svm import LinearSVC
from sklearn.calibration import CalibratedClassifierCV
from sklearn.cluster import KMeans
from sklearn.metrics import (accuracy_score, precision_score, recall_score, f1_score, roc_auc_score,
                             confusion_matrix, roc_curve, silhouette_score)

SEED = 42
BASE = Path(__file__).resolve().parent
RAIZ = BASE.parent
SALIDA_BACK = RAIZ / "backend" / "cardio_core"
SALIDA_FRONT = RAIZ / "frontend" / "src" / "data"

path = Path(sys.argv[1]) if len(sys.argv) > 1 else BASE / "datos" / "cardio_train.csv"
df = pd.read_csv(path, sep=";")
R = {"raw_rows": len(df), "raw_cols": df.shape[1]}
R["raw_stats"] = {c: {"min": float(df[c].min()), "max": float(df[c].max())} for c in ["age", "height", "weight", "ap_hi", "ap_lo"]}
R["height_by_gender"] = df.groupby("gender").height.mean().round(1).tolist()

# ---------- Fase 3: limpieza ----------
d = df.drop(columns="id")
R["dupes"] = int(d.duplicated().sum()); d = d.drop_duplicates().copy()
R["missing"] = int(d.isna().sum().sum())
d["age"] = (d.age / 365.25).round(1)
steps = []
m = d.ap_hi.between(80, 220) & d.ap_lo.between(40, 140) & (d.ap_hi > d.ap_lo)
steps.append(["Presión arterial imposible (sistólica fuera de 80–220, diastólica fuera de 40–140 o diastólica ≥ sistólica)", int((~m).sum())]); d = d[m]
m = d.height.between(130, 210) & d.weight.between(35, 200)
steps.append(["Altura fuera de 130–210 cm o peso fuera de 35–200 kg", int((~m).sum())]); d = d[m]
d["imc"] = (d.weight / (d.height / 100) ** 2).round(1)
d["gender"] = (d.gender == 2).astype(int)          # 1 = hombre, 0 = mujer
R["clean_steps"] = steps; R["clean_rows"] = len(d)
R["class_balance"] = d.cardio.value_counts().sort_index().tolist()

# ---------- Análisis exploratorio ----------
def rate(col, bins, labels):
    g = pd.cut(d[col], bins, labels=labels)
    return [[str(k), round(float(v) * 100, 1)] for k, v in d.groupby(g, observed=True).cardio.mean().items()]
R["by_age"] = rate("age", [29, 40, 45, 50, 55, 60, 66], ["30–39", "40–44", "45–49", "50–54", "55–59", "60–65"])
R["by_bp"] = rate("ap_hi", [0, 119, 129, 139, 159, 300], ["<120", "120–129", "130–139", "140–159", "≥160"])
R["by_imc"] = rate("imc", [0, 18.5, 25, 30, 35, 100], ["<18,5", "18,5–24,9", "25–29,9", "30–34,9", "≥35"])
R["by_chol"] = [[int(k), round(float(v) * 100, 1)] for k, v in d.groupby("cholesterol").cardio.mean().items()]
R["corr"] = {c: round(float(d[c].corr(d.cardio)), 3) for c in ["age", "gender", "height", "weight", "imc", "ap_hi", "ap_lo", "cholesterol", "gluc", "smoke", "alco", "active"]}
R["habits"] = {}
for v in ["smoke", "alco"]:
    g = d.groupby(v).agg(n=("cardio", "size"), rate=("cardio", "mean"), age=("age", "mean"), men=("gender", "mean"))
    R["habits"][v] = [{k: round(float(x), 3) for k, x in row.items()} for _, row in g.iterrows()]

# ---------- Fase 4: división ----------
FEATS = ["age", "gender", "height", "weight", "imc", "ap_hi", "ap_lo", "cholesterol", "gluc", "smoke", "alco", "active"]
X, y = d[FEATS], d.cardio.values
Xtr, Xte, ytr, yte = train_test_split(X, y, test_size=0.2, random_state=SEED, stratify=y)
R["split"] = [len(Xtr), len(Xte)]
cv5 = StratifiedKFold(5, shuffle=True, random_state=SEED)

# ---------- Fases 5 a 7: modelos en pipelines, validación cruzada y prueba ----------
def pipe(model, scale): return Pipeline([("scaler", StandardScaler()), ("model", model)]) if scale else Pipeline([("model", model)])
MODELS = {
    "Regresión logística": pipe(LogisticRegression(max_iter=1000), True),
    "KNN (k=25)": pipe(KNeighborsClassifier(n_neighbors=25), True),
    "SVM lineal": pipe(CalibratedClassifierCV(LinearSVC(C=1.0, random_state=SEED), cv=3), True),
    "Árbol de decisión": pipe(DecisionTreeClassifier(max_depth=6, random_state=SEED), False),
    "Random Forest": pipe(RandomForestClassifier(n_estimators=200, max_depth=10, random_state=SEED, n_jobs=-1), False),
    "Gradient Boosting": pipe(HistGradientBoostingClassifier(random_state=SEED), False),
}

def evaluate(name, model, extra=None):
    t = time.time()
    cv = cross_validate(model, Xtr, ytr, cv=cv5, scoring=["accuracy", "f1", "roc_auc"], n_jobs=-1)
    model.fit(Xtr, ytr)
    p, pr = model.predict(Xte), model.predict_proba(Xte)[:, 1]
    tn, fp, fn, tp = confusion_matrix(yte, p).ravel()
    fpr, tpr, _ = roc_curve(yte, pr); idx = np.unique(np.linspace(0, len(fpr) - 1, 50).astype(int))
    r = {"name": name, "accuracy": accuracy_score(yte, p), "precision": precision_score(yte, p), "recall": recall_score(yte, p),
         "specificity": tn / (tn + fp), "f1": f1_score(yte, p), "auc": roc_auc_score(yte, pr),
         "train_acc": accuracy_score(ytr, model.predict(Xtr)),
         "cv_acc": cv["test_accuracy"].mean(), "cv_acc_sd": cv["test_accuracy"].std(),
         "cv_f1": cv["test_f1"].mean(), "cv_auc": cv["test_roc_auc"].mean(), "cv_auc_sd": cv["test_roc_auc"].std(),
         "cm": [[int(tn), int(fp)], [int(fn), int(tp)]],
         "roc": [[round(float(fpr[i]), 3), round(float(tpr[i]), 3)] for i in idx], "secs": round(time.time() - t, 1)}
    for k, v in list(r.items()):
        if isinstance(v, (float, np.floating)) and k != "secs": r[k] = round(float(v), 4)
    if extra: r.update(extra)
    print(f"{name:32s} acc prueba {r['accuracy']:.4f} · AUC prueba {r['auc']:.4f} · AUC CV {r['cv_auc']:.4f} ({r['secs']} s)")
    return r, pr

res, probs = [], {}
for name, mdl in MODELS.items():
    r, pr = evaluate(name, mdl); res.append(r); probs[name] = pr

# ---------- Fase 8a: GridSearchCV sobre Random Forest ----------
grid = {"model__n_estimators": [100, 200, 300], "model__max_depth": [6, 8, 10, 12]}
gs = GridSearchCV(pipe(RandomForestClassifier(random_state=SEED, n_jobs=2), False), grid, cv=cv5, scoring="roc_auc", n_jobs=-1)
gs.fit(Xtr, ytr)
R["grid"] = [[int(p["model__n_estimators"]), int(p["model__max_depth"]), round(float(s), 4)]
             for p, s in zip(gs.cv_results_["params"], gs.cv_results_["mean_test_score"])]
R["grid_best"] = {"n_estimators": gs.best_params_["model__n_estimators"], "max_depth": gs.best_params_["model__max_depth"], "auc": round(float(gs.best_score_), 4)}
print("GridSearchCV, mejor combinación:", R["grid_best"])
rf_best = pipe(RandomForestClassifier(n_estimators=gs.best_params_["model__n_estimators"], max_depth=gs.best_params_["model__max_depth"], random_state=SEED, n_jobs=-1), False)
r, pr = evaluate("Random Forest ajustado (Grid)", rf_best, {"tuned": True}); res.append(r); probs[r["name"]] = pr

# ---------- Fase 8b: simulated annealing sobre Gradient Boosting ----------
rng = np.random.default_rng(SEED)
SPACE = {"learning_rate": [0.02, 0.03, 0.05, 0.08, 0.1, 0.15, 0.2], "max_depth": [2, 3, 4, 5, 6, 8],
         "max_iter": [100, 150, 200, 300, 400], "l2_regularization": [0.0, 0.1, 0.5, 1.0, 2.0]}
cv3 = StratifiedKFold(3, shuffle=True, random_state=SEED)
cache = {}
def score(s):
    key = tuple(s[k] for k in SPACE)
    if key not in cache:
        m = HistGradientBoostingClassifier(random_state=SEED, learning_rate=SPACE["learning_rate"][s["learning_rate"]], max_depth=SPACE["max_depth"][s["max_depth"]],
                                           max_iter=SPACE["max_iter"][s["max_iter"]], l2_regularization=SPACE["l2_regularization"][s["l2_regularization"]])
        cache[key] = float(cross_val_score(m, Xtr, ytr, cv=cv3, scoring="roc_auc", n_jobs=-1).mean())
    return cache[key]
def neighbour(s):
    n = dict(s); k = list(SPACE)[rng.integers(len(SPACE))]
    n[k] = int(np.clip(n[k] + rng.choice([-1, 1]), 0, len(SPACE[k]) - 1)); return n
START = {"learning_rate": 0, "max_depth": 0, "max_iter": 0, "l2_regularization": 4}   # arranque deliberadamente malo
cur = dict(START)
cur_s = score(cur); best, best_s = dict(cur), cur_s
T, alpha, trace = 0.003, 0.9, []
for it in range(1, 41):
    cand = neighbour(cur); cs = score(cand); delta = cs - cur_s
    accept = delta >= 0 or math.exp(delta / T) > rng.random()          # criterio de Metrópolis
    if accept: cur, cur_s = cand, cs
    if cur_s > best_s: best, best_s = dict(cur), cur_s
    trace.append([it, round(cs, 5), round(cur_s, 5), round(best_s, 5), round(T, 6), bool(accept), bool(delta < 0 and accept)])
    T *= alpha
best_params = {k: SPACE[k][best[k]] for k in SPACE}
R["sa"] = {"trace": trace, "best": best_params, "best_auc": round(best_s, 4), "start_auc": round(score(START), 4), "start": {k: SPACE[k][START[k]] for k in SPACE},
           "default_auc": round(score({"learning_rate": 4, "max_depth": 5, "max_iter": 0, "l2_regularization": 0}), 4), "T0": 0.003, "alpha": alpha, "evals": len(cache), "space_size": int(np.prod([len(v) for v in SPACE.values()]))}
print("Simulated annealing, mejor configuración:", best_params, round(best_s, 4))
gb_best = pipe(HistGradientBoostingClassifier(random_state=SEED, **best_params), False)
r, pr = evaluate("Gradient Boosting ajustado (SA)", gb_best, {"tuned": True}); res.append(r); probs[r["name"]] = pr
R["models"] = res

# ---------- Umbral de decisión del modelo final ----------
final = max(res, key=lambda m: m["cv_auc"])
R["final"] = final["name"]
pf = probs[final["name"]]
th = []
for t in np.round(np.arange(0.05, 0.951, 0.01), 2):
    p = (pf >= t).astype(int); tn, fp, fn, tp = confusion_matrix(yte, p).ravel()
    th.append([float(t), int(tn), int(fp), int(fn), int(tp)])
R["thresholds"] = th
def fb(r, b=2):
    t, tn, fp, fn, tp = r; pr_ = tp / (tp + fp) if tp + fp else 0; rc = tp / (tp + fn)
    return (1 + b * b) * pr_ * rc / (b * b * pr_ + rc) if pr_ + rc else 0
R["th_f2"] = max(th, key=fb)[0]
R["th_rec80"] = max(r[0] for r in th if r[4] / (r[4] + r[3]) >= 0.80)   # umbral más alto con sensibilidad ≥ 80 %

# Importancia de las variables (Random Forest ajustado)
rfm = rf_best.named_steps["model"]
R["importance"] = sorted([[f, round(float(v), 4)] for f, v in zip(FEATS, rfm.feature_importances_)], key=lambda x: -x[1])

# ---------- Fase 9: serialización del modelo final ----------
(SALIDA_BACK / "modelos").mkdir(parents=True, exist_ok=True)
final_model = {m: mdl for m, mdl in [("Random Forest ajustado (Grid)", rf_best), ("Gradient Boosting ajustado (SA)", gb_best)] + list(MODELS.items())}[final["name"]]
joblib.dump({"model": final_model, "name": final["name"], "features": FEATS, "threshold": R["th_rec80"],
             "params": best_params if final["name"].startswith("Gradient") else None,
             "sklearn": sklearn.__version__}, SALIDA_BACK / "modelos" / "modelo_final.joblib")
np.savez_compressed(SALIDA_BACK / "modelos" / "prueba_final.npz", y=yte.astype(np.int8), p=pf.astype(np.float64))

# ---------- Predictor: regresión logística con variables clínicas ----------
PF = ["age", "imc", "ap_hi", "ap_lo", "cholesterol", "active"]
Xtr_pf, Xte_pf = Xtr[PF].to_numpy(dtype=float), Xte[PF].to_numpy(dtype=float)
lrp = pipe(LogisticRegression(max_iter=1000), True).fit(Xtr_pf, ytr)
sc, lr = lrp.named_steps["scaler"], lrp.named_steps["model"]
pp = lrp.predict_proba(Xte_pf)[:, 1]
R["lr"] = {"feats": PF, "mean": sc.mean_.tolist(), "scale": sc.scale_.tolist(), "coef": lr.coef_[0].tolist(), "intercept": float(lr.intercept_[0]),
           "auc": round(float(roc_auc_score(yte, pp)), 4), "acc": round(float(accuracy_score(yte, (pp >= .5).astype(int))), 4)}
full_lr = next(m for m in res if m["name"] == "Regresión logística")
print("Predictor (regresión logística clínica):", dict(zip(PF, np.round(lr.coef_[0], 3))), "AUC", R["lr"]["auc"], "· con 12 variables", full_lr["auc"])
joblib.dump({"model": lrp, "features": PF, "auc": R["lr"]["auc"], "acc": R["lr"]["acc"], "sklearn": sklearn.__version__},
            SALIDA_BACK / "modelos" / "modelo_predictor.joblib")

# ---------- Gradiente descendente desde cero (misma regresión logística) ----------
Xs = sc.transform(Xtr_pf)
np.savez_compressed(SALIDA_BACK / "modelos" / "datos_gd.npz", X_train=Xs, y_train=ytr.astype(np.int8),
                    X_test=sc.transform(Xte_pf), y_test=yte.astype(np.int8), feats=np.array(PF))
Xs = np.c_[np.ones(len(Xs)), Xs]
def gd(lr_, iters=300):
    w = np.zeros(Xs.shape[1]); hist = []
    for i in range(iters):
        p = 1 / (1 + np.exp(-Xs @ w))
        loss = -np.mean(ytr * np.log(p + 1e-12) + (1 - ytr) * np.log(1 - p + 1e-12))
        hist.append(round(float(loss), 5))
        w -= lr_ * Xs.T @ (p - ytr) / len(ytr)            # w = w - γ·∇J(w)
    return w, hist
R["gd"] = {}
for g_ in [0.01, 0.1, 1.0]:
    w, h = gd(g_); R["gd"][str(g_)] = h[::3] + [h[-1]]
    if g_ == 1.0: R["gd_w"] = [round(float(v), 3) for v in w]
R["sk_w"] = [round(float(lr.intercept_[0]), 3)] + [round(float(v), 3) for v in lr.coef_[0]]
print("Pesos del gradiente descendente:", R["gd_w"], "\nPesos de scikit-learn:        ", R["sk_w"])

# ---------- Anexo (no supervisado): K-Means ----------
CV_ = ["age", "imc", "ap_hi", "ap_lo", "cholesterol", "gluc"]
Z = StandardScaler().fit_transform(d[CV_])
smp = np.random.RandomState(0).choice(len(Z), 15000, replace=False)
R["elbow"], R["silhouette"] = [], []
for k in range(1, 9):
    km = KMeans(k, n_init=5, random_state=SEED).fit(Z[smp]); R["elbow"].append([k, round(float(km.inertia_))])
    if k >= 2: R["silhouette"].append([k, round(float(silhouette_score(Z[smp], km.labels_, sample_size=6000, random_state=0)), 3)])
km = KMeans(3, n_init=10, random_state=SEED).fit(Z); d["cl"] = km.labels_
prof = d.groupby("cl").agg(n=("cardio", "size"), age=("age", "mean"), imc=("imc", "mean"), ap_hi=("ap_hi", "mean"), ap_lo=("ap_lo", "mean"),
                           chol=("cholesterol", "mean"), gluc=("gluc", "mean"), rate=("cardio", "mean")).sort_values("rate")
R["clusters"] = [{k: round(float(v), 2) for k, v in row.items()} for _, row in prof.iterrows()]
rank = {c: i for i, c in enumerate(prof.index)}
pts = d.sample(1200, random_state=1); jit = np.random.RandomState(3)
R["scatter"] = [[round(float(a) + jit.uniform(-.15, .15), 2), round(float(b) + jit.uniform(-1.5, 1.5), 1), rank[c]] for a, b, c in zip(pts.imc, pts.ap_hi, pts.cl)]

# ---------- Salidas ----------
(SALIDA_BACK / "datos").mkdir(parents=True, exist_ok=True)
SALIDA_FRONT.mkdir(parents=True, exist_ok=True)
for destino in [SALIDA_BACK / "datos" / "resultados.json", SALIDA_FRONT / "resultados.json"]:
    destino.write_text(json.dumps(R, ensure_ascii=False), encoding="utf-8")
print("Modelo final:", R["final"], "· umbral F2:", R["th_f2"], "· umbral con sensibilidad ≥ 80 %:", R["th_rec80"])
print("Archivos guardados en", SALIDA_BACK, "y", SALIDA_FRONT)
