"""
CardioML · API del proyecto de Machine Learning (ODS 3: salud y bienestar)
Grupo 07 · Sistemas Inteligentes · UNMSM-FISI · 2026-II

Ejecutar en local:   uvicorn main:app --reload        (documentación en http://localhost:8000/docs)
En Vercel, este archivo es el punto de entrada: Vercel detecta la instancia `app` de FastAPI.
"""
import os

from fastapi import FastAPI, HTTPException, Query, Request
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.middleware.gzip import GZipMiddleware
from fastapi.responses import JSONResponse

from cardio_core import __version__, config, descenso, evaluacion, modelos
from cardio_core.esquemas import (EvaluacionUmbral, Paciente, PacienteCompleto, Prediccion, PrediccionFinal,
                                  ResultadoDescenso, SolicitudDescenso)

DESCRIPCION = """
API del proyecto **CardioML**: predicción del riesgo de enfermedad cardiovascular con machine learning
(dataset *Cardiovascular Disease* de Kaggle, 68 523 pacientes tras la limpieza).

* **/api/resultados**: todas las cifras del entrenamiento (modelos, validación cruzada, ajuste de hiperparámetros).
* **/api/predecir**: riesgo de un paciente con la regresión logística clínica (`modelo_predictor.joblib`).
* **/api/predecir/modelo-final**: riesgo con el modelo final de 12 variables (`modelo_final.joblib`).
* **/api/umbral**: matriz de confusión y métricas del modelo final con el umbral que elijas.
* **/api/descenso-gradiente**: entrena la regresión logística con gradiente descendente desde cero.

Ejercicio académico: no es una herramienta de diagnóstico médico.
"""

app = FastAPI(title="CardioML API", description=DESCRIPCION, version=__version__,
              contact={"name": "Grupo 07 · Sistemas Inteligentes · UNMSM-FISI"})

origenes = [o.strip() for o in os.getenv("CORS_ORIGINS", "*").split(",") if o.strip()]
app.add_middleware(CORSMiddleware, allow_origins=origenes, allow_methods=["GET", "POST", "OPTIONS"], allow_headers=["*"])
app.add_middleware(GZipMiddleware, minimum_size=1000)


# ---------- Mensajes de validación en español ----------
CAMPOS = {
    "edad": "Edad", "altura": "Altura", "peso": "Peso", "sistolica": "Presión sistólica",
    "diastolica": "Presión diastólica", "colesterol": "Colesterol", "glucosa": "Glucosa", "activo": "Actividad física",
    "sexo": "Sexo", "fuma": "Fuma", "alcohol": "Alcohol", "gamma": "Tasa de aprendizaje γ",
    "iteraciones": "Iteraciones", "valor": "Umbral",
}


def _num(v) -> str:
    texto = f"{v:g}" if isinstance(v, (int, float)) else str(v)
    return texto.replace(".", ",")


def traducir_error(err: dict) -> str:
    campos = [str(x) for x in err.get("loc", []) if x not in ("body", "query", "path")]
    campo = CAMPOS.get(campos[-1], campos[-1]) if campos else "Solicitud"
    tipo, ctx = err.get("type", ""), err.get("ctx") or {}
    if tipo == "missing":
        return f"Falta un dato obligatorio: {campo.lower()}."
    if tipo == "greater_than_equal":
        return f"{campo}: debe ser mayor o igual que {_num(ctx.get('ge'))}."
    if tipo == "less_than_equal":
        return f"{campo}: debe ser menor o igual que {_num(ctx.get('le'))}."
    if tipo == "greater_than":
        return f"{campo}: debe ser mayor que {_num(ctx.get('gt'))}."
    if tipo == "less_than":
        return f"{campo}: debe ser menor que {_num(ctx.get('lt'))}."
    if tipo in ("float_parsing", "float_type", "int_parsing", "int_type", "int_from_float", "finite_number"):
        return f"{campo}: debe ser un número válido."
    if tipo in ("bool_parsing", "bool_type"):
        return f"{campo}: debe ser verdadero o falso."
    if tipo == "literal_error":
        opciones = str(ctx.get("expected", "")).replace(" or ", " o ")
        return f"{campo}: valor no permitido (opciones: {opciones})."
    if tipo == "value_error":
        return str(err.get("msg", "")).removeprefix("Value error, ")
    if tipo == "json_invalid":
        return "El cuerpo de la solicitud no es un JSON válido."
    return f"{campo}: {err.get('msg', 'valor no válido')}."


@app.exception_handler(RequestValidationError)
async def errores_de_validacion(_: Request, exc: RequestValidationError):
    mensajes = list(dict.fromkeys(traducir_error(e) for e in exc.errors()))
    return JSONResponse(status_code=422, content={"detail": " ".join(mensajes), "errores": mensajes})


# ---------- Rutas ----------
@app.get("/", tags=["Estado"], summary="Presentación de la API")
def inicio():
    return {
        "nombre": "CardioML API",
        "descripcion": "Predicción del riesgo de enfermedad cardiovascular con machine learning (ODS 3).",
        "documentacion": "/docs",
        "rutas": ["/api/salud", "/api/resultados", "/api/predecir", "/api/predecir/modelo-final",
                  "/api/umbral?valor=0.37", "/api/descenso-gradiente"],
        "aviso": config.AVISO,
    }


@app.get("/api/salud", tags=["Estado"], summary="Comprueba que la API y los modelos están cargados")
def salud():
    try:
        resumen = modelos.cargar_todo()
    except Exception as exc:  # archivo faltante, versión incompatible de scikit-learn, etc.
        raise HTTPException(status_code=503, detail=f"No se pudieron cargar los modelos: {exc}") from exc
    return {"estado": "ok", "version": __version__, **resumen}


@app.get("/api/resultados", tags=["Resultados"], summary="Cifras del entrenamiento (generadas por ml/entrenar.py)")
def resultados():
    return JSONResponse(modelos.resultados(), headers={"Cache-Control": "public, max-age=60, s-maxage=86400"})


@app.post("/api/predecir", response_model=Prediccion, tags=["Predicción"],
          summary="Riesgo con la regresión logística clínica (6 variables)")
def predecir(paciente: Paciente):
    return modelos.predecir(paciente)


@app.post("/api/predecir/modelo-final", response_model=PrediccionFinal, tags=["Predicción"],
          summary="Riesgo con el modelo final (12 variables) y el umbral del criterio de éxito")
def predecir_modelo_final(paciente: PacienteCompleto):
    return modelos.predecir_final(paciente)


@app.get("/api/umbral", response_model=EvaluacionUmbral, tags=["Evaluación"],
         summary="Matriz de confusión y métricas del modelo final con un umbral dado")
def umbral(valor: float = Query(0.5, ge=0, le=1, description="Umbral de decisión entre 0 y 1")):
    return evaluacion.evaluar_umbral(valor)


@app.post("/api/descenso-gradiente", response_model=ResultadoDescenso, tags=["Entrenamiento"],
          summary="Entrena la regresión logística con gradiente descendente desde cero")
def descenso_gradiente(solicitud: SolicitudDescenso):
    return descenso.descenso_gradiente(solicitud.gamma, solicitud.iteraciones)
