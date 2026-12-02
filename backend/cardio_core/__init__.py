"""
cardio_core: núcleo del backend de CardioML.

Carga los modelos serializados con joblib (Fase 9 del ciclo de vida), calcula las
predicciones, evalúa el modelo final con cualquier umbral y ejecuta el gradiente
descendente desde cero con los mismos datos del entrenamiento.
"""

__version__ = "1.0.0"
