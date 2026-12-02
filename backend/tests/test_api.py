"""Pruebas automáticas de la API (ejecutar desde backend/ con:  python -m pytest)."""
import math

import pytest
from fastapi.testclient import TestClient

from cardio_core import modelos
from main import app

cliente = TestClient(app)
R = modelos.resultados()

SANO = {"edad": 40, "altura": 165, "peso": 60, "sistolica": 115, "diastolica": 75, "colesterol": 1, "activo": True}
RIESGO = {"edad": 62, "altura": 158, "peso": 92, "sistolica": 170, "diastolica": 100, "colesterol": 3, "activo": False}
EXTRA = {"sexo": "hombre", "glucosa": 1, "fuma": False, "alcohol": False}


def test_salud_carga_los_modelos():
    r = cliente.get("/api/salud")
    assert r.status_code == 200
    data = r.json()
    assert data["estado"] == "ok"
    assert data["modelo_final"]["nombre"] == R["final"]
    assert data["modelo_final"]["umbral"] == R["th_rec80"]
    assert data["n_prueba"] == R["split"][1]
    assert data["versiones_coinciden"], "Los modelos se entrenaron con otra versión de scikit-learn"


def test_resultados_son_los_del_entrenamiento():
    r = cliente.get("/api/resultados")
    assert r.status_code == 200
    data = r.json()
    assert data["clean_rows"] == R["clean_rows"]
    assert len(data["models"]) == 8
    assert data["final"] == "Gradient Boosting ajustado (SA)"


def test_predictor_distingue_perfiles():
    sano = cliente.post("/api/predecir", json=SANO).json()
    riesgo = cliente.post("/api/predecir", json=RIESGO).json()
    assert sano["probabilidad"] < 0.3 and sano["nivel"] == "Riesgo bajo"
    assert riesgo["probabilidad"] > 0.7 and riesgo["nivel"] == "Riesgo alto"
    assert riesgo["clase"] == 1 and sano["clase"] == 0


def test_predictor_coincide_con_los_coeficientes_exportados():
    """El modelo cargado con joblib da lo mismo que la fórmula con los coeficientes de resultados.json."""
    L = R["lr"]
    for paciente in (SANO, RIESGO):
        imc = round(paciente["peso"] / (paciente["altura"] / 100) ** 2, 1)
        x = {"age": paciente["edad"], "imc": imc, "ap_hi": paciente["sistolica"], "ap_lo": paciente["diastolica"],
             "cholesterol": paciente["colesterol"], "active": int(paciente["activo"])}
        z = L["intercept"] + sum(c * (x[f] - m) / s for f, m, s, c in zip(L["feats"], L["mean"], L["scale"], L["coef"]))
        esperado = 1 / (1 + math.exp(-z))
        obtenido = cliente.post("/api/predecir", json=paciente).json()["probabilidad"]
        assert obtenido == pytest.approx(esperado, abs=1e-4)


def test_aportes_explican_el_logit():
    """Intercepto + suma de aportes = logit del paciente (lo que muestra la web en «Qué mueve el riesgo»)."""
    L = R["lr"]
    imc = round(RIESGO["peso"] / (RIESGO["altura"] / 100) ** 2, 1)
    x = {"age": RIESGO["edad"], "imc": imc, "ap_hi": RIESGO["sistolica"], "ap_lo": RIESGO["diastolica"],
         "cholesterol": RIESGO["colesterol"], "active": int(RIESGO["activo"])}
    logit = L["intercept"] + sum(c * (x[f] - m) / s for f, m, s, c in zip(L["feats"], L["mean"], L["scale"], L["coef"]))
    data = cliente.post("/api/predecir", json=RIESGO).json()
    assert data["logit_base"] + sum(a["aporte"] for a in data["aportes"]) == pytest.approx(logit, abs=1e-3)
    assert data["aportes"][0]["variable"] == "ap_hi"      # la presión sistólica es la que más pesa


def test_rechaza_diastolica_mayor_que_sistolica():
    r = cliente.post("/api/predecir", json={**SANO, "diastolica": 130, "sistolica": 120})
    assert r.status_code == 422
    assert "diastólica debe ser menor que la sistólica" in r.json()["detail"]


def test_rechaza_valores_fuera_de_rango_con_mensaje_en_espanol():
    r = cliente.post("/api/predecir", json={**SANO, "edad": 20})
    assert r.status_code == 422
    assert r.json()["detail"] == "Edad: debe ser mayor o igual que 30."


def test_informa_datos_faltantes():
    datos = dict(SANO)
    datos.pop("peso")
    r = cliente.post("/api/predecir", json=datos)
    assert r.status_code == 422
    assert "Falta un dato obligatorio: peso." in r.json()["errores"]


def test_umbral_reproduce_la_tabla_del_entrenamiento():
    for t, vn, fp, fn, vp in R["thresholds"]:
        data = cliente.get("/api/umbral", params={"valor": t}).json()
        assert (data["vn"], data["fp"], data["fn"], data["vp"]) == (vn, fp, fn, vp)


def test_umbral_elegido_cumple_el_criterio_de_exito():
    elegido = cliente.get("/api/umbral", params={"valor": R["th_rec80"]}).json()
    siguiente = cliente.get("/api/umbral", params={"valor": round(R["th_rec80"] + 0.01, 2)}).json()
    assert elegido["cumple_criterio"] and elegido["sensibilidad"] >= 0.80
    assert not siguiente["cumple_criterio"]          # es el umbral más alto que llega al 80 %


def test_umbral_fuera_de_rango():
    r = cliente.get("/api/umbral", params={"valor": 1.5})
    assert r.status_code == 422
    assert r.json()["detail"] == "Umbral: debe ser menor o igual que 1."


def test_descenso_reproduce_el_informe():
    data = cliente.post("/api/descenso-gradiente", json={"gamma": 1.0, "iteraciones": 300}).json()
    curva = data["perdidas"][::3] + [data["perdidas"][-1]]
    assert curva == pytest.approx(R["gd"]["1.0"], abs=2e-5)
    assert data["pesos"] == pytest.approx(R["gd_w"], abs=2e-3)
    assert data["diferencia_maxima"] < 0.01           # llega a los mismos pesos que scikit-learn
    assert data["estado"] == "convergió"


def test_tasa_pequena_converge_lento():
    lento = cliente.post("/api/descenso-gradiente", json={"gamma": 0.01, "iteraciones": 300}).json()
    rapido = cliente.post("/api/descenso-gradiente", json={"gamma": 1.0, "iteraciones": 300}).json()
    assert all(b <= a for a, b in zip(lento["perdidas"], lento["perdidas"][1:]))
    assert lento["perdida_final"] > rapido["perdida_final"]
    assert lento["estado"] == "sigue bajando"


def test_tasa_demasiado_grande_no_converge_bien():
    data = cliente.post("/api/descenso-gradiente", json={"gamma": 8.0, "iteraciones": 100}).json()
    assert data["estado"] in ("oscila", "diverge")


def test_descenso_valida_parametros():
    r = cliente.post("/api/descenso-gradiente", json={"gamma": 0, "iteraciones": 300})
    assert r.status_code == 422
    assert r.json()["detail"] == "Tasa de aprendizaje γ: debe ser mayor que 0."


def test_modelo_final_aplica_el_umbral():
    alto = cliente.post("/api/predecir/modelo-final", json={**RIESGO, **EXTRA}).json()
    bajo = cliente.post("/api/predecir/modelo-final", json={**SANO, **EXTRA, "sexo": "mujer"}).json()
    for data in (alto, bajo):
        assert 0 <= data["probabilidad"] <= 1
        assert data["umbral"] == R["th_rec80"]
        assert data["positivo"] == (data["probabilidad"] >= data["umbral"])
    assert alto["probabilidad"] > bajo["probabilidad"] and alto["positivo"]


def test_cors_permite_al_frontend():
    r = cliente.get("/api/salud", headers={"Origin": "http://localhost:3000"})
    assert r.headers.get("access-control-allow-origin") in ("*", "http://localhost:3000")


def test_tasa_enorme_diverge():
    data = cliente.post("/api/descenso-gradiente", json={"gamma": 20.0, "iteraciones": 60}).json()
    assert data["estado"] == "diverge"
