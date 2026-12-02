# CardioML · Machine learning para el ODS 3

Predicción del riesgo de enfermedad cardiovascular con machine learning.
Grupo 07 · Sistemas Inteligentes · UNMSM-FISI · 2026-II · Docente: Delgadillo Avila de Mauricio, Rosa Sumactika.

El proyecto tiene la misma arquitectura que el del algoritmo genético:

- **backend/**: API en **FastAPI** que carga los modelos serializados con `joblib` (Fase 9) y calcula predicciones, métricas por umbral y el gradiente descendente en vivo.
- **frontend/**: interfaz en **Next.js** (React y TypeScript) con seis pantallas: Problema, Modelos, Entrenar, Umbral, Predictor y Conclusiones.
- **ml/**: script de entrenamiento completo (`entrenar.py`) y el dataset de Kaggle.

> Ejercicio académico: no es una herramienta de diagnóstico médico.

---

## 1. Requisitos

| Programa | Versión | Descarga |
|---|---|---|
| Python | **3.12, 3.13 o 3.14** (3.11 o anteriores no sirven) | https://www.python.org/downloads/ |
| Node.js | **20.9 o superior** (recomendado: la versión LTS) | https://nodejs.org/ |

En Windows, al instalar Python marca la casilla **«Add python.exe to PATH»**.

---

## 2. Ejecutar en local (la forma rápida)

Abre **dos ventanas**, una para cada parte, y déjalas abiertas.

**Windows:** doble clic en

1. `backend\iniciar_backend.bat` → crea el entorno virtual, instala las dependencias y enciende la API en http://localhost:8000
2. `frontend\iniciar_frontend.bat` → instala las dependencias y enciende la web en http://localhost:3000

**macOS / Linux:**

```bash
./backend/iniciar_backend.sh
./frontend/iniciar_frontend.sh      # en otra terminal
```

Luego abre **http://localhost:3000**. La documentación interactiva de la API está en **http://localhost:8000/docs**.
La primera vez tarda unos minutos porque se descargan las dependencias; las siguientes arranca en segundos.

---

## 3. Ejecutar en local (paso a paso)

### Backend

```bash
cd backend
python -m venv .venv
# Windows (cmd):        .venv\Scripts\activate
# Windows (PowerShell): .venv\Scripts\Activate.ps1
# macOS / Linux:        source .venv/bin/activate
pip install -r requirements.txt
uvicorn main:app --reload
```

### Frontend

```bash
cd frontend
npm install
npm run dev
```

El frontend busca la API en `http://localhost:8000`. Si la API está en otra dirección, copia `.env.example` como
`.env.local`, cambia `NEXT_PUBLIC_API_URL` y vuelve a ejecutar `npm run dev`.

### Pruebas automáticas del backend

```bash
cd backend
pip install -r requirements-dev.txt
python -m pytest
```

Son 18 pruebas. Comprueban, por ejemplo, que la API reproduce exactamente las cifras del informe (la tabla de umbrales y
las curvas del gradiente descendente), que los mensajes de error salen en español y que el umbral 0,37 es el más alto con
sensibilidad ≥ 80 %.

---

## 4. Subir a Vercel

Igual que en el proyecto de AG, se crean **dos proyectos en Vercel** desde el mismo repositorio de GitHub.

1. Sube la carpeta `cardioml` a un repositorio de GitHub (sin `node_modules`, `.venv` ni `.next`; el `.gitignore` ya los excluye).
2. **Backend:** en https://vercel.com/new importa el repositorio y en **Root Directory** elige `backend`.
   Vercel detecta FastAPI solo (lee `main.py`, `requirements.txt` y `.python-version`). Pulsa **Deploy** y copia la URL,
   por ejemplo `https://cardioml-back.vercel.app`. Comprueba que `https://…/docs` abre la documentación.
3. **Frontend:** importa el mismo repositorio otra vez, ahora con **Root Directory** = `frontend` (Vercel detecta Next.js).
   Antes de pulsar **Deploy**, en **Environment Variables** agrega:

   | Nombre | Valor |
   |---|---|
   | `NEXT_PUBLIC_API_URL` | la URL del backend del paso 2, sin `/` al final |

4. Abre la URL del frontend. En el pie de página debe decir **«API conectada»**.

Notas:

- Si cambias `NEXT_PUBLIC_API_URL` después, haz **Redeploy** del frontend: el valor se fija al compilar.
- Por defecto la API acepta peticiones de cualquier origen. Para restringirla, agrega en el proyecto del backend la
  variable `CORS_ORIGINS` con la URL del frontend (puedes poner varias separadas por comas).
- El backend pesa unos 280 MB con scikit-learn, NumPy y SciPy; el límite de Vercel para funciones de Python es 500 MB.
- La primera petición después de un rato sin uso tarda unos segundos (arranque en frío); las siguientes son inmediatas.

También se puede desplegar con la CLI de Vercel: `npx vercel` dentro de `backend` y luego dentro de `frontend`.

---

## 5. Rutas de la API

| Método | Ruta | Qué hace |
|---|---|---|
| GET | `/api/salud` | Estado de la API y de los modelos cargados |
| GET | `/api/resultados` | Todas las cifras del entrenamiento (`resultados.json`) |
| POST | `/api/predecir` | Riesgo con la regresión logística clínica (6 variables) |
| POST | `/api/predecir/modelo-final` | Riesgo con el modelo final (12 variables) y el umbral 0,37 |
| GET | `/api/umbral?valor=0.37` | Matriz de confusión y métricas del modelo final con ese umbral |
| POST | `/api/descenso-gradiente` | Entrena la regresión logística con gradiente descendente desde cero |

Ejemplo de cuerpo para `/api/predecir`:

```json
{ "edad": 55, "altura": 172, "peso": 88, "sistolica": 150, "diastolica": 95, "colesterol": 2, "activo": false }
```

---

## 6. Reentrenar los modelos (opcional)

Los modelos ya vienen entrenados. Para regenerarlos (por ejemplo, si cambias el preprocesamiento):

```bash
cd ml
pip install -r requirements.txt
python entrenar.py
```

Tarda unos 5 minutos. Reescribe `backend/cardio_core/datos/resultados.json`, los archivos de `backend/cardio_core/modelos/`
y la copia de respaldo `frontend/src/data/resultados.json`. Los resultados son reproducibles (`random_state=42`):
salen las mismas cifras del informe y de la presentación.

---

## 7. Estructura

```
cardioml/
├── backend/
│   ├── main.py                    API FastAPI (punto de entrada; Vercel la detecta sola)
│   ├── cardio_core/
│   │   ├── modelos.py             carga de los .joblib y predicción
│   │   ├── evaluacion.py          métricas del modelo final con cualquier umbral
│   │   ├── descenso.py            gradiente descendente desde cero (NumPy)
│   │   ├── esquemas.py            validación de entradas y salidas (Pydantic)
│   │   ├── datos/resultados.json
│   │   └── modelos/               modelo_final.joblib, modelo_predictor.joblib, prueba_final.npz, datos_gd.npz
│   ├── tests/test_api.py          18 pruebas (pytest)
│   ├── requirements.txt
│   └── iniciar_backend.bat / .sh
├── frontend/
│   ├── src/app/                   pantallas (inicio, problema, modelos, entrenar, umbral, predictor, conclusiones)
│   ├── src/components/            cabecera, pie, tarjetas y gráficos SVG
│   ├── src/lib/                   cliente de la API, formato de números, descargas PNG/CSV
│   ├── src/data/resultados.json   respaldo: la web se ve aunque la API esté apagada
│   ├── package.json
│   └── iniciar_frontend.bat / .sh
└── ml/
    ├── entrenar.py                ciclo de vida completo del modelo (fases 1 a 9)
    ├── datos/cardio_train.csv     Cardiovascular Disease dataset (Kaggle, S. Ulianova)
    └── requirements.txt
```

---

## 8. Problemas frecuentes

- **«No se pudo conectar con la API»**: el backend no está encendido o `NEXT_PUBLIC_API_URL` apunta a otra dirección.
  Enciende `iniciar_backend` y pulsa «reintentar» en el pie de página.
- **Error al instalar numpy o scikit-learn**: tu Python es 3.11 o anterior. Instala Python 3.12 o superior, borra la
  carpeta `backend\.venv` y vuelve a ejecutar `iniciar_backend`.
- **PowerShell no deja activar el entorno** (`Activate.ps1`): usa el `.bat`, o ejecuta antes
  `Set-ExecutionPolicy -Scope Process -ExecutionPolicy Bypass`.
- **El puerto 8000 o 3000 está ocupado**: cierra la otra ventana que lo usa, o cambia el puerto
  (`uvicorn main:app --port 8001` y `NEXT_PUBLIC_API_URL=http://localhost:8001` en `frontend/.env.local`).
- **Aviso `InconsistentVersionWarning` de scikit-learn**: instalaste otra versión de scikit-learn. Usa
  `pip install -r requirements.txt` (fija la 1.9.1) o reentrena con `ml/entrenar.py`.

---

Datos: Ulianova, S. (2019). *Cardiovascular disease dataset*. Kaggle. https://www.kaggle.com/datasets/sulianova/cardiovascular-disease-dataset
