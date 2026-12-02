"""Esquemas de entrada y salida de la API (validados con Pydantic)."""
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, model_validator


class Paciente(BaseModel):
    """Datos de una consulta básica. Los rangos son los de los datos de entrenamiento."""

    model_config = ConfigDict(json_schema_extra={"examples": [
        {"edad": 55, "altura": 172, "peso": 88, "sistolica": 150, "diastolica": 95, "colesterol": 2, "activo": False}
    ]})

    edad: float = Field(..., ge=30, le=65, description="Edad en años (30 a 65, el rango del dataset)")
    altura: float = Field(..., ge=130, le=210, description="Altura en cm")
    peso: float = Field(..., ge=35, le=200, description="Peso en kg")
    sistolica: float = Field(..., ge=80, le=220, description="Presión sistólica en mmHg")
    diastolica: float = Field(..., ge=40, le=140, description="Presión diastólica en mmHg")
    colesterol: Literal[1, 2, 3] = Field(..., description="1 = normal, 2 = elevado, 3 = muy elevado")
    activo: bool = Field(..., description="¿Hace actividad física?")

    @model_validator(mode="after")
    def _presion_coherente(self):
        if self.diastolica >= self.sistolica:
            raise ValueError("La presión diastólica debe ser menor que la sistólica.")
        return self


class PacienteCompleto(Paciente):
    """Las 12 variables que usa el modelo final (Gradient Boosting ajustado con simulated annealing)."""

    model_config = ConfigDict(json_schema_extra={"examples": [
        {"edad": 55, "sexo": "hombre", "altura": 172, "peso": 88, "sistolica": 150, "diastolica": 95,
         "colesterol": 2, "glucosa": 1, "fuma": False, "alcohol": False, "activo": False}
    ]})

    sexo: Literal["mujer", "hombre"] = Field(..., description="Sexo del paciente")
    glucosa: Literal[1, 2, 3] = Field(..., description="1 = normal, 2 = elevada, 3 = muy elevada")
    fuma: bool = Field(..., description="¿Declara fumar?")
    alcohol: bool = Field(..., description="¿Declara consumir alcohol?")


class Aporte(BaseModel):
    variable: str
    nombre: str
    valor: float = Field(..., description="Valor del paciente en la unidad original")
    z: float = Field(..., description="Valor estandarizado (desviaciones estándar respecto al promedio)")
    aporte: float = Field(..., description="Coeficiente × z: cuánto suma o resta al logit respecto al paciente promedio")


class Prediccion(BaseModel):
    probabilidad: float = Field(..., description="Probabilidad estimada de enfermedad cardiovascular (0 a 1)")
    clase: int = Field(..., description="1 si la probabilidad es ≥ 0,5 (el modelo predice enfermedad)")
    nivel: str
    imc: float
    logit_base: float = Field(..., description="Intercepto: logit del paciente promedio")
    aportes: list[Aporte]
    modelo: str
    auc_prueba: float
    aviso: str


class PrediccionFinal(BaseModel):
    probabilidad: float
    umbral: float
    positivo: bool = Field(..., description="True si la probabilidad supera el umbral del criterio de éxito")
    decision: str
    imc: float
    modelo: str
    nota: str
    aviso: str


class EvaluacionUmbral(BaseModel):
    umbral: float
    vp: int
    fp: int
    fn: int
    vn: int
    sensibilidad: float
    especificidad: float
    precision: float
    exactitud: float
    f1: float
    tasa_falsos_positivos: float
    cumple_criterio: bool = Field(..., description="Sensibilidad ≥ 80 % (criterio de éxito de la Fase 1)")
    n_prueba: int
    modelo: str


class SolicitudDescenso(BaseModel):
    model_config = ConfigDict(json_schema_extra={"examples": [{"gamma": 1.0, "iteraciones": 300}]})

    gamma: float = Field(1.0, gt=0, le=20, description="Tasa de aprendizaje γ (entre 0 y 20)")
    iteraciones: int = Field(300, ge=1, le=2000, description="Número de iteraciones")


class ResultadoDescenso(BaseModel):
    gamma: float
    iteraciones: int
    perdidas: list[float] = Field(..., description="Pérdida logarítmica J(w) al inicio de cada iteración")
    perdida_final: float
    variables: list[str]
    pesos: list[float] = Field(..., description="Intercepto y coeficientes aprendidos")
    pesos_sklearn: list[float]
    diferencia_maxima: float = Field(..., description="Mayor diferencia absoluta con los pesos de scikit-learn")
    auc_prueba: float
    exactitud_prueba: float
    estado: Literal["convergió", "sigue bajando", "oscila", "diverge"]
    tiempo_ms: float
    n_entrenamiento: int
